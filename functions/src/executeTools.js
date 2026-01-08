// functions/src/executeTools.js
const axios = require('axios');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

function getAnalysisUrl() {
  return process.env.ANALYSIS_SERVICE_URL || 'http://localhost:8080';
}

async function getDatasetPath(userId, datasetId) {
  const db = getFirestore();
  const datasetDoc = await db
    .collection('users')
    .doc(userId)
    .collection('datasets')
    .doc(datasetId)
    .get();

  if (!datasetDoc.exists) {
    throw new Error(`Dataset ${datasetId} not found`);
  }

  return datasetDoc.data().storagePath;
}

async function getDatasetMetadata(userId, datasetId) {
  const db = getFirestore();
  const datasetDoc = await db
    .collection('users')
    .doc(userId)
    .collection('datasets')
    .doc(datasetId)
    .get();

  if (!datasetDoc.exists) {
    return null;
  }

  return datasetDoc.data();
}

async function listUserDatasets(userId) {
  const db = getFirestore();
  const datasetsSnapshot = await db
    .collection('users')
    .doc(userId)
    .collection('datasets')
    .orderBy('createdAt', 'desc')
    .get();

  return datasetsSnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));
}

async function updateDatasetResults(userId, datasetId, resultType, results) {
  const db = getFirestore();
  await db
    .collection('users')
    .doc(userId)
    .collection('datasets')
    .doc(datasetId)
    .update({
      [`analysisResults.${resultType}`]: results,
      [`analysisResults.${resultType}Timestamp`]: FieldValue.serverTimestamp(),
      status: 'ready',
      updatedAt: FieldValue.serverTimestamp(),
    });
}

async function executeScRNATool(toolName, input, userId) {
  console.log(`Executing tool: ${toolName}`, input);

  const axiosConfig = {
    timeout: 500000, // 8+ minutes - must be less than Firebase Function timeout (540s)
  };

  try {
    switch (toolName) {
      case 'list_user_datasets': {
        const datasets = await listUserDatasets(userId);
        return {
          success: true,
          datasets: datasets.map((d) => ({
            id: d.id,
            name: d.name,
            status: d.status,
            uploadedAt: d.createdAt?.toDate?.()?.toISOString() || 'unknown',
            nCells: d.analysisResults?.qc?.cells_after || d.metadata?.nCells || 'unknown',
            nGenes: d.metadata?.nGenes || 'unknown',
          })),
        };
      }

      case 'get_dataset_info': {
        const metadata = await getDatasetMetadata(userId, input.dataset_id);
        if (!metadata) {
          return { success: false, error: 'Dataset not found' };
        }
        return {
          success: true,
          info: {
            name: metadata.name,
            status: metadata.status,
            uploadedAt: metadata.createdAt?.toDate?.()?.toISOString(),
            nCells: metadata.analysisResults?.qc?.cells_after || metadata.metadata?.nCells || 'unknown',
            nGenes: metadata.metadata?.nGenes || 'unknown',
            hasQC: !!metadata.analysisResults?.qc,
            hasClustering: !!metadata.analysisResults?.clustering,
            hasMarkers: !!metadata.analysisResults?.markers,
          },
        };
      }

      case 'run_quality_control': {
        const datasetPath = await getDatasetPath(userId, input.dataset_id);

        console.log(`Calling QC endpoint with path: ${datasetPath}`);

        const response = await axios.post(
          `${getAnalysisUrl()}/qc`,
          {
            dataset_path: datasetPath,
            output_path: `users/${userId}/processed/${input.dataset_id}/qc.h5ad`,
            min_genes: input.min_genes || 200,
            max_genes: input.max_genes || 5000,
            max_mito_pct: input.max_mito_pct || 20,
          },
          axiosConfig
        );

        console.log('QC response:', response.data);

        await updateDatasetResults(userId, input.dataset_id, 'qc', response.data);

        return response.data;
      }

      case 'run_clustering': {
        const datasetPath = await getDatasetPath(userId, input.dataset_id);
        const metadata = await getDatasetMetadata(userId, input.dataset_id);
        const inputPath = metadata?.analysisResults?.qc?.output_path || datasetPath;

        console.log(`Calling clustering endpoint with path: ${inputPath}`);

        const response = await axios.post(
          `${getAnalysisUrl()}/cluster`,
          {
            dataset_path: inputPath,
            output_path: `users/${userId}/processed/${input.dataset_id}/clustered.h5ad`,
            n_pcs: input.n_pcs || 50,
            resolution: input.resolution || 1.0,
          },
          axiosConfig
        );

        console.log('Clustering response:', response.data);

        await updateDatasetResults(userId, input.dataset_id, 'clustering', response.data);

        return response.data;
      }

      case 'find_marker_genes': {
        const metadata = await getDatasetMetadata(userId, input.dataset_id);
        const datasetPath = metadata?.analysisResults?.clustering?.output_path;

        if (!datasetPath) {
          return {
            success: false,
            error: 'Clustering must be run before finding marker genes',
          };
        }

        console.log(`Calling markers endpoint with path: ${datasetPath}`);

        const response = await axios.post(
          `${getAnalysisUrl()}/markers`,
          {
            dataset_path: datasetPath,
            cluster: input.cluster || 'all',
            n_genes: input.n_genes || 10,
          },
          axiosConfig
        );

        console.log('Markers response:', response.data);

        await updateDatasetResults(userId, input.dataset_id, 'markers', response.data);

        return response.data;
      }

      case 'generate_plot': {
        const metadata = await getDatasetMetadata(userId, input.dataset_id);

        let datasetPath;
        if (metadata?.analysisResults?.clustering?.output_path) {
          datasetPath = metadata.analysisResults.clustering.output_path;
        } else if (metadata?.analysisResults?.qc?.output_path) {
          datasetPath = metadata.analysisResults.qc.output_path;
        } else {
          datasetPath = metadata?.storagePath;
        }

        console.log(`Calling plot endpoint with path: ${datasetPath}`);

        const response = await axios.post(
          `${getAnalysisUrl()}/plot`,
          {
            dataset_id: input.dataset_id,
            dataset_path: datasetPath,
            plot_type: input.plot_type,
            genes: input.genes || [],
            color_by: input.color_by || 'leiden',
            user_id: userId,
          },
          axiosConfig
        );

        console.log('Plot response:', response.data);

        return response.data;
      }

      default:
        return { success: false, error: `Unknown tool: ${toolName}` };
    }
  } catch (error) {
    console.error(`Error executing tool ${toolName}:`, error.message);
    if (error.code === 'ECONNABORTED') {
      return {
        success: false,
        error: 'Analysis timed out. The dataset may be too large. Try with a smaller dataset.',
      };
    }
    return {
      success: false,
      error: error.response?.data?.error || error.message,
    };
  }
}

module.exports = { executeScRNATool, getDatasetMetadata, listUserDatasets };