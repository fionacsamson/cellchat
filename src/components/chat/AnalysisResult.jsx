// src/components/chat/AnalysisResult.jsx
import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, ExternalLink } from 'lucide-react';

function AnalysisResult({ result }) {
  const [expanded, setExpanded] = useState(true);

  if (!result) return null;

  // Plot result
  if (result.plot_url) {
    return (
      <div className="my-4 rounded-lg overflow-hidden border border-gray-200">
        <img 
          src={result.plot_url} 
          alt="Analysis plot"
          className="w-full"
        />
        <div className="p-2 bg-gray-50 flex justify-end gap-2">
          <a 
            href={result.plot_url} 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1"
          >
            <ExternalLink className="w-4 h-4" />
            Open full size
          </a>
          <a 
            href={result.plot_url} 
            download
            className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1"
          >
            <Download className="w-4 h-4" />
            Download
          </a>
        </div>
      </div>
    );
  }

  // Marker genes result
  if (result.markers) {
    return <MarkerGenesTable markers={result.markers} />;
  }

  // Clustering result
  if (result.cluster_sizes || result.n_clusters) {
    return <ClusterSummary result={result} />;
  }

  // QC result
  if (result.cells_before !== undefined) {
    return <QCSummary result={result} />;
  }

  // Generic JSON result
  return (
    <div className="my-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
      <button 
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 text-sm font-medium text-gray-600"
      >
        {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        Analysis Result
      </button>
      {expanded && (
        <pre className="mt-2 text-xs text-gray-600 overflow-x-auto">
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}

function QCSummary({ result }) {
  const percentRemoved = ((result.cells_removed / result.cells_before) * 100).toFixed(1);
  
  return (
    <div className="my-4 p-4 bg-green-50 rounded-lg border border-green-200">
      <h4 className="font-semibold text-green-800 mb-2">Quality Control Complete</h4>
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-gray-600">Cells before:</span>
          <span className="ml-2 font-medium">{result.cells_before.toLocaleString()}</span>
        </div>
        <div>
          <span className="text-gray-600">Cells after:</span>
          <span className="ml-2 font-medium text-green-700">{result.cells_after.toLocaleString()}</span>
        </div>
        <div>
          <span className="text-gray-600">Cells removed:</span>
          <span className="ml-2 font-medium text-red-600">{result.cells_removed.toLocaleString()} ({percentRemoved}%)</span>
        </div>
        <div>
          <span className="text-gray-600">Median genes/cell:</span>
          <span className="ml-2 font-medium">{Math.round(result.median_genes_per_cell).toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}

function ClusterSummary({ result }) {
  return (
    <div className="my-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
      <h4 className="font-semibold text-blue-800 mb-2">Clustering Complete</h4>
      <p className="text-sm text-gray-700 mb-3">
        Found <span className="font-bold text-blue-700">{result.n_clusters}</span> cell clusters
      </p>
      {result.cluster_sizes && (
        <div className="grid grid-cols-4 gap-2 text-sm">
          {Object.entries(result.cluster_sizes)
            .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
            .map(([cluster, size]) => (
              <div key={cluster} className="bg-white rounded px-2 py-1 text-center">
                <span className="text-gray-500">C{cluster}:</span>
                <span className="ml-1 font-medium">{size}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

function MarkerGenesTable({ markers }) {
  const [selectedCluster, setSelectedCluster] = useState(Object.keys(markers)[0]);

  return (
    <div className="my-4 rounded-lg border border-gray-200 overflow-hidden">
      <div className="bg-gray-50 p-3 border-b border-gray-200">
        <h4 className="font-semibold text-gray-800 mb-2">Marker Genes</h4>
        <div className="flex flex-wrap gap-2">
          {Object.keys(markers).sort((a, b) => parseInt(a) - parseInt(b)).map((cluster) => (
            <button
              key={cluster}
              onClick={() => setSelectedCluster(cluster)}
              className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                selectedCluster === cluster
                  ? 'bg-primary-500 text-white'
                  : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-100'
              }`}
            >
              Cluster {cluster}
            </button>
          ))}
        </div>
      </div>
      
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-600">Gene</th>
              <th className="px-4 py-2 text-left font-medium text-gray-600">Log2 FC</th>
              <th className="px-4 py-2 text-left font-medium text-gray-600">Adj. P-value</th>
              <th className="px-4 py-2 text-left font-medium text-gray-600">Score</th>
            </tr>
          </thead>
          <tbody>
            {markers[selectedCluster]?.map((gene, i) => (
              <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                <td className="px-4 py-2 font-mono font-medium text-gray-800">{gene.names}</td>
                <td className="px-4 py-2 text-gray-600">
                  {typeof gene.logfoldchanges === 'number' ? gene.logfoldchanges.toFixed(2) : gene.logfoldchanges}
                </td>
                <td className="px-4 py-2 text-gray-600">
                  {typeof gene.pvals_adj === 'number' ? gene.pvals_adj.toExponential(2) : gene.pvals_adj}
                </td>
                <td className="px-4 py-2 text-gray-600">
                  {typeof gene.scores === 'number' ? gene.scores.toFixed(2) : gene.scores}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AnalysisResult;