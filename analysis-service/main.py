# analysis-service/main.py
"""
CellChat Analysis Service
Provides scRNA-seq analysis endpoints using Scanpy
"""

import os
import tempfile
import logging
import shutil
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


def download_file(storage_path, local_path):
    """Download a single file from Cloud Storage"""
    bucket = get_bucket()
    blob = bucket.blob(storage_path)
    blob.download_to_filename(local_path)
    return local_path


def load_dataset(dataset_path):
    """Download and load h5ad file or 10X folder from Cloud Storage"""
    logger.info(f"Loading dataset from: {dataset_path}")
    
    bucket = get_bucket()
    
    # Check if it's a folder (10X format) or single file by listing contents
    blobs = list(bucket.list_blobs(prefix=dataset_path))
    
    if len(blobs) == 0:
        raise ValueError(f"No files found at {dataset_path}")
    
    logger.info(f"Found {len(blobs)} files at path")
    for b in blobs:
        logger.info(f"  - {b.name}")
    
    # Check if it's a single h5ad file (exact match)
    if len(blobs) == 1 and blobs[0].name.endswith('.h5ad'):
        tmp = tempfile.NamedTemporaryFile(suffix='.h5ad', delete=False)
        blobs[0].download_to_filename(tmp.name)
        logger.info(f"Loading single h5ad file: {tmp.name}")
        adata = sc.read_h5ad(tmp.name)
        os.unlink(tmp.name)
        logger.info(f"Loaded h5ad: {adata.n_obs} cells, {adata.n_vars} genes")
        return adata
    
    # Check if path ends with .h5ad (single file with prefix matching other files)
    if dataset_path.endswith('.h5ad'):
        for blob in blobs:
            if blob.name == dataset_path:
                tmp = tempfile.NamedTemporaryFile(suffix='.h5ad', delete=False)
                blob.download_to_filename(tmp.name)
                logger.info(f"Loading h5ad file: {tmp.name}")
                adata = sc.read_h5ad(tmp.name)
                os.unlink(tmp.name)
                logger.info(f"Loaded h5ad: {adata.n_obs} cells, {adata.n_vars} genes")
                return adata
    
    # Check if it's 10X format (multiple .gz files)
    gz_files = [b for b in blobs if b.name.endswith('.gz')]
    
    if gz_files:
        logger.info(f"Found {len(gz_files)} .gz files, treating as 10X format")
        
        # Create temp directory for 10X files
        tmp_dir = tempfile.mkdtemp()
        logger.info(f"Downloading 10X files to: {tmp_dir}")
        
        try:
            for blob in gz_files:
                # Get just the filename from the path
                filename = os.path.basename(blob.name)
                local_path = os.path.join(tmp_dir, filename)
                blob.download_to_filename(local_path)
                logger.info(f"Downloaded: {filename} ({os.path.getsize(local_path)} bytes)")
            
            # List downloaded files
            downloaded = os.listdir(tmp_dir)
            logger.info(f"Files in temp directory: {downloaded}")
            
            # Load 10X data using scanpy
            try:
                # Try to read as 10X mtx format with gene symbols
                logger.info("Attempting to read 10X data with var_names='gene_symbols'")
                adata = sc.read_10x_mtx(tmp_dir, var_names='gene_symbols', cache=False)
                logger.info(f"Successfully loaded 10X data: {adata.n_obs} cells, {adata.n_vars} genes")
            except Exception as e:
                logger.warning(f"Failed with gene_symbols: {e}")
                try:
                    # Try with gene_ids
                    logger.info("Attempting to read 10X data with var_names='gene_ids'")
                    adata = sc.read_10x_mtx(tmp_dir, var_names='gene_ids', cache=False)
                    logger.info(f"Successfully loaded 10X data: {adata.n_obs} cells, {adata.n_vars} genes")
                except Exception as e2:
                    logger.error(f"Failed with gene_ids: {e2}")
                    raise ValueError(f"Could not read 10X files. First error: {e}, Second error: {e2}")
            
            return adata
            
        finally:
            # Clean up temp directory
            shutil.rmtree(tmp_dir)
    
    # If it's h5ad files in a folder
    h5ad_blobs = [b for b in blobs if b.name.endswith('.h5ad')]
    if h5ad_blobs:
        # Use the first h5ad file found
        tmp = tempfile.NamedTemporaryFile(suffix='.h5ad', delete=False)
        h5ad_blobs[0].download_to_filename(tmp.name)
        logger.info(f"Loading h5ad from folder: {tmp.name}")
        adata = sc.read_h5ad(tmp.name)
        os.unlink(tmp.name)
        logger.info(f"Loaded h5ad: {adata.n_obs} cells, {adata.n_vars} genes")
        return adata
    
    raise ValueError(f"Could not determine format for dataset at {dataset_path}. Files found: {[b.name for b in blobs]}")


def save_dataset(adata, storage_path):
    """Save AnnData to a temp file and upload to Cloud Storage"""
    tmp = tempfile.NamedTemporaryFile(suffix='.h5ad', delete=False)
    adata.write_h5ad(tmp.name)
    
    bucket = get_bucket()
    blob = bucket.blob(storage_path)
    blob.upload_from_filename(tmp.name)
    
    os.unlink(tmp.name)
    logger.info(f"Saved dataset to: {storage_path}")
    
    return storage_path


def upload_plot(local_path, storage_path):
    """Upload plot image to Cloud Storage and return public URL"""
    logger.info(f"Uploading plot to: {storage_path}")
    
    bucket = get_bucket()
    blob = bucket.blob(storage_path)
    blob.upload_from_filename(local_path, content_type='image/png')
    
    # Make publicly accessible
    blob.make_public()
    
    return blob.public_url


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
    """
    try:
        data = request.json
        logger.info(f"QC request: {data}")
        
        # Load dataset
        adata = load_dataset(data['dataset_path'])
        n_before = adata.n_obs
        
        # Make sure we have gene names as strings
        adata.var_names_make_unique()
        
        # Calculate QC metrics
        # Identify mitochondrial genes (handle different naming conventions)
        mito_genes = adata.var_names.str.upper().str.startswith('MT-') | \
                     adata.var_names.str.upper().str.startswith('MT.')
        adata.var['mt'] = mito_genes
        
        logger.info(f"Found {mito_genes.sum()} mitochondrial genes")
        
        sc.pp.calculate_qc_metrics(adata, qc_vars=['mt'], percent_top=None, inplace=True)
        
        # Get parameters
        min_genes = data.get('min_genes', 200)
        max_genes = data.get('max_genes', 5000)
        max_mito = data.get('max_mito_pct', 20)
        
        logger.info(f"Filtering with min_genes={min_genes}, max_genes={max_genes}, max_mito={max_mito}")
        
        # Filter cells
        sc.pp.filter_cells(adata, min_genes=min_genes)
        adata = adata[adata.obs.n_genes_by_counts < max_genes, :].copy()
        adata = adata[adata.obs.pct_counts_mt < max_mito, :].copy()
        
        # Filter genes (at least 3 cells)
        sc.pp.filter_genes(adata, min_cells=3)
        
        n_after = adata.n_obs
        
        logger.info(f"Cells before: {n_before}, after: {n_after}")
        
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
    """
    try:
        data = request.json
        logger.info(f"Clustering request: {data}")
        
        # Load dataset
        adata = load_dataset(data['dataset_path'])
        
        logger.info(f"Starting clustering on {adata.n_obs} cells, {adata.n_vars} genes")
        
        # Normalization
        sc.pp.normalize_total(adata, target_sum=1e4)
        sc.pp.log1p(adata)
        
        # Store raw counts for later
        adata.raw = adata
        
        # Find highly variable genes
        sc.pp.highly_variable_genes(adata, n_top_genes=min(2000, adata.n_vars - 1), flavor='seurat_v3', subset=False)
        
        logger.info(f"Found {adata.var.highly_variable.sum()} highly variable genes")
        
        # Subset to HVGs for dimensionality reduction
        adata_hvg = adata[:, adata.var.highly_variable].copy()
        
        # Scale
        sc.pp.scale(adata_hvg, max_value=10)
        
        # PCA
        n_pcs = min(data.get('n_pcs', 50), adata_hvg.n_vars - 1, adata_hvg.n_obs - 1)
        logger.info(f"Running PCA with {n_pcs} components")
        sc.tl.pca(adata_hvg, n_comps=n_pcs)
        
        # Copy PCA results back to main object
        adata.obsm['X_pca'] = adata_hvg.obsm['X_pca']
        adata.uns['pca'] = adata_hvg.uns['pca']
        
        # Neighbors
        logger.info("Computing neighbors")
        sc.pp.neighbors(adata, n_pcs=n_pcs)
        
        # UMAP
        logger.info("Computing UMAP")
        sc.tl.umap(adata)
        
        # Leiden clustering
        resolution = data.get('resolution', 1.0)
        logger.info(f"Running Leiden clustering with resolution {resolution}")
        sc.tl.leiden(adata, resolution=resolution)
        
        # Get cluster statistics
        cluster_counts = adata.obs['leiden'].value_counts().to_dict()
        
        logger.info(f"Found {len(cluster_counts)} clusters")
        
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
        
        logger.info(f"Finding markers for {adata.obs['leiden'].nunique()} clusters")
        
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
        clusters = sorted(adata.obs['leiden'].unique().tolist(), key=lambda x: int(x) if x.isdigit() else x)
        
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
        
        logger.info(f"Found markers for {len(results)} clusters")
        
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
    """
    try:
        data = request.json
        logger.info(f"Plot request: {data}")
        
        # Load dataset
        adata = load_dataset(data['dataset_path'])
        
        plot_type = data['plot_type']
        
        # Create figure
        fig = None
        
        if plot_type == 'umap':
            if 'X_umap' not in adata.obsm:
                return jsonify({
                    'success': False,
                    'error': 'UMAP coordinates not found. Run clustering first.'
                }), 400
            
            color_by = data.get('color_by', 'leiden')
            
            fig, ax = plt.subplots(figsize=(10, 8))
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
            var_names = set(adata.var_names.tolist())
            if adata.raw is not None:
                var_names = var_names.union(set(adata.raw.var_names.tolist()))
            
            valid_genes = [g for g in genes if g in var_names]
            
            if not valid_genes:
                return jsonify({
                    'success': False,
                    'error': f'None of the specified genes found in dataset: {genes}'
                }), 400
            
            sc.pl.violin(adata, valid_genes, groupby='leiden', show=False)
            fig = plt.gcf()
            
        elif plot_type == 'heatmap':
            genes = data.get('genes', [])
            if not genes:
                return jsonify({
                    'success': False,
                    'error': 'No genes specified for heatmap'
                }), 400
            
            var_names = set(adata.var_names.tolist())
            if adata.raw is not None:
                var_names = var_names.union(set(adata.raw.var_names.tolist()))
            
            valid_genes = [g for g in genes if g in var_names]
            
            if not valid_genes:
                return jsonify({
                    'success': False,
                    'error': f'None of the specified genes found in dataset: {genes}'
                }), 400
            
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
            
            var_names = set(adata.var_names.tolist())
            if adata.raw is not None:
                var_names = var_names.union(set(adata.raw.var_names.tolist()))
            
            valid_genes = [g for g in genes if g in var_names]
            
            if not valid_genes:
                return jsonify({
                    'success': False,
                    'error': f'None of the specified genes found in dataset: {genes}'
                }), 400
            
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
        
        logger.info(f"Generated {plot_type} plot: {plot_url}")
        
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
            'n_cells': int(adata.n_obs),
            'n_genes': int(adata.n_vars),
            'has_umap': 'X_umap' in adata.obsm,
            'has_pca': 'X_pca' in adata.obsm,
            'has_clustering': 'leiden' in adata.obs,
            'obs_columns': list(adata.obs.columns),
            'var_columns': list(adata.var.columns)
        }
        
        if 'leiden' in adata.obs:
            info['n_clusters'] = int(adata.obs['leiden'].nunique())
            info['cluster_sizes'] = {str(k): int(v) for k, v in adata.obs['leiden'].value_counts().to_dict().items()}
        
        return jsonify({'success': True, 'info': info})
        
    except Exception as e:
        logger.error(f"Info error: {str(e)}", exc_info=True)
        return jsonify({'success': False, 'error': str(e)}), 500


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 8080))
    app.run(host='0.0.0.0', port=port, debug=False)