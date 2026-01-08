// src/components/chat/AnalysisResult.jsx
import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, ExternalLink } from 'lucide-react';

function AnalysisResult({ result }) {
  const [expanded, setExpanded] = useState(false);

  if (!result || Object.keys(result).length === 0) return null;

  // Plot result
  if (result.plot_url) {
    return (
      <div className="my-3 rounded-lg overflow-hidden border border-gray-200">
        <a href={result.plot_url} target="_blank" rel="noopener noreferrer">
          <img 
            src={result.plot_url} 
            alt="Analysis plot"
            className="w-full"
          />
        </a>
        <div className="p-2 bg-gray-50 flex justify-end gap-2">
          <a 
            href={result.plot_url} 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
          >
            <ExternalLink className="w-4 h-4" />
            Open full size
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

  // Generic JSON result - collapsible
  return (
    <div className="my-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
      <button 
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 text-sm font-medium text-gray-600 w-full"
      >
        {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        Analysis Result
      </button>
      {expanded && (
        <pre className="mt-2 text-xs text-gray-600 overflow-x-auto whitespace-pre-wrap">
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}

function QCSummary({ result }) {
  const percentRemoved = ((result.cells_removed / result.cells_before) * 100).toFixed(1);
  
  return (
    <div className="my-3 p-4 bg-green-50 rounded-lg border border-green-200">
      <h4 className="font-semibold text-green-800 mb-2">✓ Quality Control Complete</h4>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <span className="text-gray-600">Cells before:</span>
          <span className="ml-2 font-medium">{result.cells_before?.toLocaleString()}</span>
        </div>
        <div>
          <span className="text-gray-600">Cells after:</span>
          <span className="ml-2 font-medium text-green-700">{result.cells_after?.toLocaleString()}</span>
        </div>
        <div>
          <span className="text-gray-600">Cells removed:</span>
          <span className="ml-2 font-medium text-orange-600">{result.cells_removed?.toLocaleString()} ({percentRemoved}%)</span>
        </div>
        <div>
          <span className="text-gray-600">Genes remaining:</span>
          <span className="ml-2 font-medium">{result.genes_remaining?.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}

function ClusterSummary({ result }) {
  return (
    <div className="my-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
      <h4 className="font-semibold text-blue-800 mb-2">✓ Clustering Complete</h4>
      <p className="text-sm text-gray-700 mb-3">
        Found <span className="font-bold text-blue-700">{result.n_clusters}</span> cell clusters
      </p>
      {result.cluster_sizes && (
        <div className="flex flex-wrap gap-2 text-sm">
          {Object.entries(result.cluster_sizes)
            .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
            .map(([cluster, size]) => (
              <div key={cluster} className="bg-white rounded px-2 py-1 border border-blue-100">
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

  if (!markers || Object.keys(markers).length === 0) {
    return null;
  }

  return (
    <div className="my-3 rounded-lg border border-gray-200 overflow-hidden">
      <div className="bg-gray-50 p-3 border-b border-gray-200">
        <h4 className="font-semibold text-gray-800 mb-2">Marker Genes</h4>
        <div className="flex flex-wrap gap-1">
          {Object.keys(markers).sort((a, b) => parseInt(a) - parseInt(b)).map((cluster) => (
            <button
              key={cluster}
              onClick={() => setSelectedCluster(cluster)}
              className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                selectedCluster === cluster
                  ? 'bg-blue-500 text-white'
                  : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-100'
              }`}
            >
              C{cluster}
            </button>
          ))}
        </div>
      </div>
      
      <div className="overflow-x-auto max-h-64">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="px-3 py-2 text-left font-medium text-gray-600">Gene</th>
              <th className="px-3 py-2 text-left font-medium text-gray-600">Log2 FC</th>
              <th className="px-3 py-2 text-left font-medium text-gray-600">P-adj</th>
            </tr>
          </thead>
          <tbody>
            {markers[selectedCluster]?.map((gene, i) => (
              <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                <td className="px-3 py-1.5 font-mono font-medium text-gray-800">{gene.names}</td>
                <td className="px-3 py-1.5 text-gray-600">
                  {typeof gene.logfoldchanges === 'number' ? gene.logfoldchanges.toFixed(2) : '-'}
                </td>
                <td className="px-3 py-1.5 text-gray-600">
                  {typeof gene.pvals_adj === 'number' ? gene.pvals_adj.toExponential(1) : '-'}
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