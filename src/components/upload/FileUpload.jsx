import { useState, useRef } from 'react';
import { Upload, File, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { formatFileSize, isValidScRNAFile, getFileExtension } from '../../utils/helpers';

function FileUpload({ onFileSelect, uploadProgress, uploadedFiles }) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const validateAndSelectFile = (file) => {
    setError(null);

    if (!file) return;

    // Check file type
    if (!isValidScRNAFile(file.name)) {
        setError('Invalid file type. Please upload .h5ad, .csv, .gz, .fastq, .rds, or other scRNA-seq files.');
      return;
    }

    // Check file size (max 5GB)
    if (file.size > 5 * 1024 * 1024 * 1024) {
        setError('File too large. Maximum size is 5GB.');
        return;
    }

    onFileSelect(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSelectFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSelectFile(e.target.files[0]);
    }
  };

  const handleClick = () => {
    inputRef.current?.click();
  };

  return (
    <div className="p-6">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">Upload scRNA-seq Data</h2>
      
      {/* Drop zone */}
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={handleClick}
        className={`
          relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer
          transition-all duration-200
          ${dragActive 
            ? 'border-primary-500 bg-primary-50 drag-active' 
            : 'border-gray-300 hover:border-primary-400 hover:bg-gray-50'}
          ${error ? 'border-red-300 bg-red-50' : ''}
        `}
      >
        <input
  ref={inputRef}
  type="file"
  accept=".h5ad,.csv,.tsv,.mtx,.h5,.gz,.fastq,.fq,.rds,.rdata,.rda,.loom,.zarr,.txt,*"
  onChange={handleChange}
  className="hidden"
/>

        <div className="flex flex-col items-center">
          <div className={`
            w-16 h-16 rounded-full flex items-center justify-center mb-4
            ${dragActive ? 'bg-primary-100' : 'bg-gray-100'}
          `}>
            <Upload className={`w-8 h-8 ${dragActive ? 'text-primary-500' : 'text-gray-400'}`} />
          </div>

          <p className="text-lg font-medium text-gray-700 mb-1">
            {dragActive ? 'Drop your file here' : 'Drag & drop your scRNA-seq file'}
          </p>
          <p className="text-sm text-gray-500 mb-4">
            or click to browse
          </p>

          <div className="flex flex-wrap gap-2 justify-center">
          {['.h5ad', '.csv', '.gz', '.fastq', '.rds', 'no ext'].map((ext) => (
              <span key={ext} className="px-2 py-1 bg-gray-100 rounded text-xs text-gray-600 font-mono">
                {ext}
              </span>
            ))}
          </div>

          <p className="text-xs text-gray-400 mt-4">
            Maximum file size: 5GB
            </p>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-600">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Upload progress */}
      {uploadProgress !== null && uploadProgress < 100 && (
        <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center gap-3 mb-2">
            <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
            <span className="text-sm text-blue-700">Uploading...</span>
          </div>
          <div className="w-full bg-blue-200 rounded-full h-2">
            <div 
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          <p className="text-xs text-blue-600 mt-1 text-right">{uploadProgress}%</p>
        </div>
      )}

      {/* Uploaded files list */}
      {uploadedFiles && uploadedFiles.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-gray-600 mb-3">Uploaded Files</h3>
          <div className="space-y-2">
            {uploadedFiles.map((file) => (
              <div 
                key={file.id} 
                className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg"
              >
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <File className="w-5 h-5 text-green-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-700 truncate">{file.name}</p>
                  <p className="text-xs text-gray-500">
                    {formatFileSize(file.size)} • {getFileExtension(file.name).toUpperCase()}
                  </p>
                </div>
                <CheckCircle className="w-5 h-5 text-green-500" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sample data option */}
      <div className="mt-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
        <p className="text-sm font-medium text-gray-700 mb-2">Don't have data yet?</p>
        <button 
          onClick={() => {
            // This will be implemented later to load sample PBMC data
            console.log('Load sample data');
          }}
          className="text-sm text-primary-600 hover:text-primary-700 font-medium"
        >
          Try with sample PBMC dataset →
        </button>
      </div>
    </div>
  );
}

export default FileUpload;