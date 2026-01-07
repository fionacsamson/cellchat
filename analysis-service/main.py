# analysis-service/main.py
"""
CellChat Analysis Service
Provides scRNA-seq analysis endpoints using Scanpy
"""

import os
import json
import tempfile
import logging
from flask import Flask, request, jsonify
from google.cloud import storage
import scanpy as sc
import numpy as np
import matplotlib
matplotlib.use('Agg')  # Non-interactive backend
import matplotlib.pyplot as plt

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize Flask
app = Flask(__name__)

# Initialize Cloud Storage client
storage_client = storage.Client()
BUCKET_NAME = os.environ.get('STORAGE_BUCKET', 'your-project-id.appspot.com')

def get_bucket():
    """Get the Cloud Storage bucket"""
    return storage_client.bucket(BUCKET_NAME)

def download_dataset(storage_path):
    """Download h5ad file from Cloud Storage to temp file"""
    logger.info(f"Downloading dataset from: {storage_path}")
    
    bucket = get_bucket()
    blob = bucket.blob(storage_path)
    
    # Create temp file
    tmp = tempfile.NamedTemporaryFile(suffix='.h5ad', delete=False)
    blob.download_to_filename(tmp.name)
    
    logger.info(f"Downloaded to: {tmp.name}")
    return tmp.name

def upload_dataset(local_path, storage_path):
    """Upload h5ad file to Cloud Storage"""
    logger.info(f"Uploading dataset to: {storage_path}")
    
    bucket = get_bucket()
    blob = bucket.blob(storage_path)
    blob.upload_from_filename(local_path)
    
    return f"gs://{BUCKET_NAME}/{storage_path}"

def upload_plot(local_path, storage_path):
    """Upload plot image to Cloud Storage and return public URL"""
    logger.info(f"Uploading plot to: {storage_path}")
    
    bucket = get_bucket()
    blob = bucket.blob(storage_path)
    blob.upload_from_filename(local_path, content_type='image/png')
    
    # Make publicly accessible
    blob.make_public()
    
    return blob.public_url

def load_dataset(storage_path):
    """Download and load an AnnData object"""
    local_path = download_dataset(storage_path)
    adata = sc.read_h5ad(local_path)
    
    # Clean up temp file
    os.unlink(local_path)
    
    return adata

def save_dataset(adata, storage_path):
    """Save AnnData to a temp file and upload to Cloud Storage"""
    tmp = tempfile.NamedTemporaryFile(suffix='.h5ad', delete=False)
    adata.write_h5ad(tmp.name)
    upload_dataset(tmp.name, storage_path)
    os.unlink(tmp.name)
    
    return storage_path


@app.route('/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'scanpy_version': sc.__version__
    })


@app.route('/qc', methods=['POST'])
def quality_control():
    """
    Run quality control on scRNA-seq data
    
    Expected JSON body:
    {
        "dataset_path": "path/to/file.h5ad",
        "output_path": "path/to/output.h5ad",
        "min_genes": 200,
        "max_genes": 5000,
        "max_mito_pct": 20
    }
    """
    try:
        data = request.json
        logger.info(f"QC request: {data}")
        
        # Load dataset
        adata = load_dataset(data['dataset_path'])
        n_before = adata.n_obs
        
        # Calculate QC metrics
        # Identify mitochondrial genes
        adata.var['mt'] = adata.var_names.str.startswith('MT-') | adata.var_names.str.startswith('mt-')
        sc.pp.calculate_qc_metrics(adata, qc_vars=['mt'], percent_top=None, inplace=True)
        
        # Get parameters
        min_genes = data.get('min_genes', 200)
        max_genes = data.get('max_genes', 5000)
        max_mito = data.get('max_mito_pct', 20)
        
        # Filter cells
        sc.pp.filter_cells(adata, min_genes=min_genes)
        adata = adata[adata.obs.n_genes_by_counts < max_genes, :]
        adata = adata[adata.obs.pct_counts_mt < max_mito, :]
        
        # Filter genes (at least 3 cells)
        sc.pp.filter_genes(adata, min_cells=3)
        
        n_after = adata.n_obs
        
        # Save processed data
        output_path = data['output_path']
        save_dataset(adata, output_path)
        
        return jsonify({
            'success': True,
            'cells_before': int(n_before),
            'cells_after': int(n_after),
            'cells_removed': int(n_before - n_after),
            'genes_remaining': int(adata.n_vars),
            'median_genes_per_cell': float(np.median(adata.obs.n_genes_by_counts)),
            'median_counts_per_cell': float(np.median(adata.obs.total_counts)),
            'median_mito_pct': float(np.median(adata.obs.pct_counts_mt)),
            'output_path': output_path
        })
        
    except Exception as e:
        logger.error(f"QC error: {str(e)}", exc_info=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/cluster', methods=['POST'])
def cluster():
    """
    Run clustering pipeline: normalize, HVG, PCA, neighbors, UMAP, Leiden
    
    Expected JSON body:
    {
        "dataset_path": "path/to/qc_file.h5ad",
        "output_path": "path/to/clustered.h5ad",
        "n_pcs": 50,
        "resolution": 1.0
    }
    """
    try:
        data = request.json
        logger.info(f"Clustering request: {data}")
        
        # Load dataset
        adata = load_dataset(data['dataset_path'])
        
        # Normalization
        sc.pp.normalize_total(adata, target_sum=1e4)
        sc.pp.log1p(adata)
        
        # Store raw counts for later
        adata.raw = adata
        
        # Find highly variable genes
        sc.pp.highly_variable_genes(adata, n_top_genes=2000, flavor='seurat_v3', subset=False)
        
        # Subset to HVGs for dimensionality reduction
        adata_hvg = adata[:, adata.var.highly_variable].copy()
        
        # Scale
        sc.pp.scale(adata_hvg, max_value=10)
        
        # PCA
        n_pcs = min(data.get('n_pcs', 50), adata_hvg.n_vars - 1, adata_hvg.n_obs - 1)
        sc.tl.pca(adata_hvg, n_comps=n_pcs)
        
        # Copy PCA results back to main object
        adata.obsm['X_pca'] = adata_hvg.obsm['X_pca']
        adata.varm['PCs'] = np.zeros((adata.n_vars, n_pcs))
        adata.varm['PCs'][adata.var.highly_variable] = adata_hvg.varm['PCs']
        adata.uns['pca'] = adata_hvg.uns['pca']
        
        # Neighbors
        sc.pp.neighbors(adata, n_pcs=n_pcs)
        
        # UMAP
        sc.tl.umap(adata)
        
        # Leiden clustering
        resolution = data.get('resolution', 1.0)
        sc.tl.leiden(adata, resolution=resolution)
        
        # Get cluster statistics
        cluster_counts = adata.obs['leiden'].value_counts().to_dict()
        
        # Save
        output_path = data['output_path']
        save_dataset(adata, output_path)
        
        return jsonify({
            'success': True,
            'n_clusters': len(cluster_counts),
            'cluster_sizes': {str(k): int(v) for k, v in cluster_counts.items()},
            'n_pcs_used': n_pcs,
            'resolution': resolution,
            'output_path': output_path
        })
        
    except Exception as e:
        logger.error(f"Clustering error: {str(e)}", exc_info=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/markers', methods=['POST'])
def find_markers():
    """
    Find marker genes for each cluster
    
    Expected JSON body:
    {
        "dataset_path": "path/to/clustered.h5ad",
        "cluster": "all" or "0",
        "n_genes": 10
    }
    """
    try:
        data = request.json
        logger.info(f"Markers request: {data}")
        
        # Load dataset
        adata = load_dataset(data['dataset_path'])
        
        # Check if leiden clustering exists
        if 'leiden' not in adata.obs:
            return jsonify({
                'success': False, 
                'error': 'Dataset has not been clustered. Run clustering first.'
            }), 400
        
        # Use raw data if available
        if adata.raw is not None:
            adata_for_de = adata.raw.to_adata()
            adata_for_de.obs = adata.obs
        else:
            adata_for_de = adata
        
        # Run differential expression
        sc.tl.rank_genes_groups(adata_for_de, 'leiden', method='wilcoxon')
        
        n_genes = data.get('n_genes', 10)
        cluster_filter = data.get('cluster', 'all')
        
        results = {}
        clusters = adata.obs['leiden'].unique().tolist()
        
        if cluster_filter != 'all':
            clusters = [cluster_filter]
        
        for cluster in clusters:
            try:
                df = sc.get.rank_genes_groups_df(adata_for_de, group=str(cluster))
                top_genes = df.head(n_genes)
                
                results[str(cluster)] = top_genes[['names', 'scores', 'pvals_adj', 'logfoldchanges']].to_dict('records')
            except Exception as e:
                logger.warning(f"Could not get markers for cluster {cluster}: {e}")
                results[str(cluster)] = []
        
        return jsonify({
            'success': True,
            'markers': results,
            'n_clusters': len(clusters)
        })
        
    except Exception as e:
        logger.error(f"Markers error: {str(e)}", exc_info=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/plot', methods=['POST'])
def generate_plot():
    """
    Generate visualization
    
    Expected JSON body:
    {
        "dataset_path": "path/to/file.h5ad",
        "dataset_id": "abc123",
        "user_id": "user123",
        "plot_type": "umap" | "violin" | "heatmap" | "dotplot",
        "genes": ["CD3D", "CD4"],  # for violin/heatmap/dotplot
        "color_by": "leiden"  # for umap
    }
    """
    try:
        data = request.json
        logger.info(f"Plot request: {data}")
        
        # Load dataset
        adata = load_dataset(data['dataset_path'])
        
        plot_type = data['plot_type']
        
        # Create figure
        fig, ax = plt.subplots(figsize=(10, 8))
        
        if plot_type == 'umap':
            if 'X_umap' not in adata.obsm:
                return jsonify({
                    'success': False,
                    'error': 'UMAP coordinates not found. Run clustering first.'
                }), 400
            
            color_by = data.get('color_by', 'leiden')
            sc.pl.umap(adata, color=color_by, ax=ax, show=False, 
                      legend_loc='on data' if color_by == 'leiden' else 'right margin')
            
        elif plot_type == 'violin':
            genes = data.get('genes', [])
            if not genes:
                return jsonify({
                    'success': False,
                    'error': 'No genes specified for violin plot'
                }), 400
            
            # Filter to genes that exist in the dataset
            valid_genes = [g for g in genes if g in adata.var_names or (adata.raw and g in adata.raw.var_names)]
            
            if not valid_genes:
                return jsonify({
                    'success': False,
                    'error': f'None of the specified genes found in dataset: {genes}'
                }), 400
            
            plt.close(fig)  # Close the initial figure
            sc.pl.violin(adata, valid_genes, groupby='leiden', show=False)
            fig = plt.gcf()
            
        elif plot_type == 'heatmap':
            genes = data.get('genes', [])
            if not genes:
                return jsonify({
                    'success': False,
                    'error': 'No genes specified for heatmap'
                }), 400
            
            valid_genes = [g for g in genes if g in adata.var_names or (adata.raw and g in adata.raw.var_names)]
            
            if not valid_genes:
                return jsonify({
                    'success': False,
                    'error': f'None of the specified genes found in dataset: {genes}'
                }), 400
            
            plt.close(fig)
            sc.pl.heatmap(adata, valid_genes, groupby='leiden', show=False, 
                         swap_axes=True, cmap='viridis')
            fig = plt.gcf()
            
        elif plot_type == 'dotplot':
            genes = data.get('genes', [])
            if not genes:
                return jsonify({
                    'success': False,
                    'error': 'No genes specified for dotplot'
                }), 400
            
            valid_genes = [g for g in genes if g in adata.var_names or (adata.raw and g in adata.raw.var_names)]
            
            if not valid_genes:
                return jsonify({
                    'success': False,
                    'error': f'None of the specified genes found in dataset: {genes}'
                }), 400
            
            plt.close(fig)
            sc.pl.dotplot(adata, valid_genes, groupby='leiden', show=False)
            fig = plt.gcf()
            
        else:
            return jsonify({
                'success': False,
                'error': f'Unknown plot type: {plot_type}'
            }), 400
        
        # Save plot to temp file
        tmp = tempfile.NamedTemporaryFile(suffix='.png', delete=False)
        fig.savefig(tmp.name, dpi=150, bbox_inches='tight', facecolor='white')
        plt.close(fig)
        
        # Upload to Cloud Storage
        user_id = data.get('user_id', 'unknown')
        dataset_id = data.get('dataset_id', 'unknown')
        import time
        timestamp = int(time.time())
        storage_path = f"users/{user_id}/plots/{dataset_id}/{plot_type}_{timestamp}.png"
        
        plot_url = upload_plot(tmp.name, storage_path)
        
        # Clean up
        os.unlink(tmp.name)
        
        return jsonify({
            'success': True,
            'plot_url': plot_url,
            'plot_type': plot_type
        })
        
    except Exception as e:
        logger.error(f"Plot error: {str(e)}", exc_info=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/info', methods=['POST'])
def dataset_info():
    """Get basic information about a dataset"""
    try:
        data = request.json
        adata = load_dataset(data['dataset_path'])
        
        info = {
            'n_cells': adata.n_obs,
            'n_genes': adata.n_vars,
            'has_umap': 'X_umap' in adata.obsm,
            'has_pca': 'X_pca' in adata.obsm,
            'has_clustering': 'leiden' in adata.obs,
            'obs_columns': list(adata.obs.columns),
            'var_columns': list(adata.var.columns)
        }
        
        if 'leiden' in adata.obs:
            info['n_clusters'] = adata.obs['leiden'].nunique()
            info['cluster_sizes'] = adata.obs['leiden'].value_counts().to_dict()
        
        return jsonify({'success': True, 'info': info})
        
    except Exception as e:
        logger.error(f"Info error: {str(e)}", exc_info=True)
        return jsonify({'success': False, 'error': str(e)}), 500


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 8080))
    app.run(host='0.0.0.0', port=port, debug=False)