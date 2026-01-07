// functions/src/tools.js
// Defines all the scRNA-seq analysis tools Claude can use

const scRNATools = [
    {
      name: "run_quality_control",
      description: `Run quality control on scRNA-seq data. This filters out low-quality cells based on:
  - Number of genes detected per cell
  - Total UMI counts per cell  
  - Percentage of mitochondrial reads (indicator of cell stress/death)
  
  Use this as the first step after data upload.`,
      input_schema: {
        type: "object",
        properties: {
          dataset_id: {
            type: "string",
            description: "The ID of the uploaded dataset to analyze"
          },
          min_genes: {
            type: "integer",
            description: "Minimum number of genes a cell must express to be kept (default: 200)"
          },
          max_genes: {
            type: "integer",
            description: "Maximum number of genes per cell - filters potential doublets (default: 5000)"
          },
          max_mito_pct: {
            type: "number",
            description: "Maximum percentage of mitochondrial reads allowed (default: 20)"
          }
        },
        required: ["dataset_id"]
      }
    },
    {
      name: "run_clustering",
      description: `Perform the full clustering pipeline on QC-filtered data:
  1. Normalize counts (to 10,000 per cell)
  2. Log-transform the data
  3. Find highly variable genes
  4. Scale the data
  5. Run PCA for dimensionality reduction
  6. Compute neighborhood graph
  7. Run UMAP for visualization
  8. Perform Leiden clustering to identify cell populations
  
  This is typically run after quality control.`,
      input_schema: {
        type: "object",
        properties: {
          dataset_id: {
            type: "string",
            description: "The ID of the dataset (should be QC-filtered)"
          },
          n_pcs: {
            type: "integer",
            description: "Number of principal components to use (default: 50)"
          },
          resolution: {
            type: "number",
            description: "Leiden clustering resolution - higher = more clusters (default: 1.0)"
          }
        },
        required: ["dataset_id"]
      }
    },
    {
      name: "find_marker_genes",
      description: `Find differentially expressed marker genes for each cluster.
  Uses the Wilcoxon rank-sum test to identify genes that are significantly 
  upregulated in each cluster compared to all other cells.
  
  Returns top marker genes with statistics including log fold change and adjusted p-values.
  Run this after clustering to identify what makes each cluster unique.`,
      input_schema: {
        type: "object",
        properties: {
          dataset_id: {
            type: "string",
            description: "The ID of the clustered dataset"
          },
          cluster: {
            type: "string",
            description: "Specific cluster number to analyze, or 'all' for all clusters (default: 'all')"
          },
          n_genes: {
            type: "integer",
            description: "Number of top marker genes to return per cluster (default: 10)"
          }
        },
        required: ["dataset_id"]
      }
    },
    {
      name: "generate_plot",
      description: `Generate visualizations of the scRNA-seq data.
  
  Available plot types:
  - umap: Dimensionality reduction plot showing cell clusters or gene expression
  - violin: Violin plots showing gene expression distribution across clusters
  - heatmap: Heatmap of gene expression across clusters
  - dotplot: Dot plot showing expression level and percentage of expressing cells`,
      input_schema: {
        type: "object",
        properties: {
          dataset_id: {
            type: "string",
            description: "The ID of the dataset to visualize"
          },
          plot_type: {
            type: "string",
            enum: ["umap", "violin", "heatmap", "dotplot"],
            description: "Type of plot to generate"
          },
          genes: {
            type: "array",
            items: { type: "string" },
            description: "List of gene names to visualize (required for violin/heatmap/dotplot)"
          },
          color_by: {
            type: "string",
            description: "For UMAP: what to color by - 'leiden' for clusters, or a gene name for expression"
          }
        },
        required: ["dataset_id", "plot_type"]
      }
    },
    {
      name: "get_dataset_info",
      description: "Get basic information about a dataset including number of cells, genes, and available metadata.",
      input_schema: {
        type: "object",
        properties: {
          dataset_id: {
            type: "string",
            description: "The ID of the dataset"
          }
        },
        required: ["dataset_id"]
      }
    },
    {
      name: "list_user_datasets",
      description: "List all datasets uploaded by the current user.",
      input_schema: {
        type: "object",
        properties: {},
        required: []
      }
    }
  ];
  
  module.exports = { scRNATools };