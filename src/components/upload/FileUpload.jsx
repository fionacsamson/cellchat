// src/components/upload/FileUpload.jsx
import { useState, useRef } from 'react';
import { Upload, File, CheckCircle, AlertCircle, Loader2, Folder, Database } from 'lucide-react';
import { formatFileSize } from '../../utils/helpers';

function FileUpload({ onFileSelect, onFolderSelect, onLoadSample, uploadProgress, uploadedFiles, isLoadingSample }) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState(null);
  const [uploadMode, setUploadMode] = useState('file');
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);

  const validSingleFileExtensions = ['.h5ad', '.csv', '.tsv', '.h5'];
  const valid10XFiles = ['matrix.mtx.gz', 'features.tsv.gz', 'genes.tsv.gz', 'barcodes.tsv.gz'];

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const isValidSingleFile = (filename) => {
    return validSingleFileExtensions.some(ext => filename.toLowerCase().endsWith(ext));
  };

  const is10XFile = (filename) => {
    const lowerName = filename.toLowerCase();
    return valid10XFiles.some(f => lowerName.endsWith(f)) || 
           lowerName.endsWith('.mtx.gz') || 
           lowerName.endsWith('.tsv.gz');
  };

  const validateAndSelectFiles = (files) => {
    setError(null);

    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);

    if (fileArray.length === 1 && isValidSingleFile(fileArray[0].name)) {
      const file = fileArray[0];
      if (file.size > 500 * 1024 * 1024) {
        setError('File too large. Maximum size is 500MB.');
        return;
      }
      onFileSelect(file);
      return;
    }

    const tenXFiles = fileArray.filter(f => is10XFile(f.name));
    
    if (tenXFiles.length >= 2) {
      const hasMatrix = tenXFiles.some(f => f.name.toLowerCase().includes('matrix'));
      const hasBarcodes = tenXFiles.some(f => f.name.toLowerCase().includes('barcodes'));
      const hasFeatures = tenXFiles.some(f => 
        f.name.toLowerCase().includes('features') || f.name.toLowerCase().includes('genes')
      );

      if (hasMatrix && hasBarcodes && hasFeatures) {
        const totalSize = tenXFiles.reduce((sum, f) => sum + f.size, 0);
        if (totalSize > 1000 * 1024 * 1024) {
          setError('Total file size too large. Maximum is 1GB for 10X data.');
          return;
        }
        
        if (onFolderSelect) {
          onFolderSelect(tenXFiles);
        }
        return;
      } else {
        setError('10X folder must contain matrix.mtx.gz, features.tsv.gz (or genes.tsv.gz), and barcodes.tsv.gz');
        return;
      }
    }

    if (fileArray.length === 1 && fileArray[0].name.endsWith('.gz')) {
      setError('For 10X data, please upload the entire folder containing matrix.mtx.gz, features.tsv.gz, and barcodes.tsv.gz files. Click "10X Folder" and select the folder.');
      return;
    }

    setError('Please upload a .h5ad file or a folder containing 10X Genomics files (matrix.mtx.gz, features.tsv.gz, barcodes.tsv.gz)');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const items = e.dataTransfer.items;
    const files = [];

    if (items) {
      const traverseFileTree = async (item, path = '') => {
        return new Promise((resolve) => {
          if (item.isFile) {
            item.file((file) => {
              files.push(file);
              resolve();
            });
          } else if (item.isDirectory) {
            const dirReader = item.createReader();
            dirReader.readEntries(async (entries) => {
              for (const entry of entries) {
                await traverseFileTree(entry, path + item.name + '/');
              }
              resolve();
            });
          }
        });
      };

      const promises = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i].webkitGetAsEntry();
        if (item) {
          promises.push(traverseFileTree(item));
        }
      }

      Promise.all(promises).then(() => {
        validateAndSelectFiles(files);
      });
    } else {
      validateAndSelectFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e) => {
    validateAndSelectFiles(e.target.files);
    e.target.value = '';
  };

  const handleFolderChange = (e) => {
    validateAndSelectFiles(e.target.files);
    e.target.value = '';
  };

  const handleClick = () => {
    if (uploadMode === 'folder') {
      folderInputRef.current?.click();
    } else {
      fileInputRef.current?.click();
    }
  };

  return (
    <div className="p-6">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">Upload scRNA-seq Data</h2>
      
      {/* Upload mode toggle */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setUploadMode('file')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            uploadMode === 'file'
              ? 'bg-blue-500 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          <File className="w-4 h-4 inline mr-2" />
          Single File
        </button>
        <button
          onClick={() => setUploadMode('folder')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            uploadMode === 'folder'
              ? 'bg-blue-500 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          <Folder className="w-4 h-4 inline mr-2" />
          10X Folder
        </button>
      </div>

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
            ? 'border-blue-500 bg-blue-50' 
            : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'}
          ${error ? 'border-red-300 bg-red-50' : ''}
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".h5ad,.csv,.tsv,.h5,.gz"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={folderInputRef}
          type="file"
          webkitdirectory=""
          directory=""
          multiple
          onChange={handleFolderChange}
          className="hidden"
        />

        <div className="flex flex-col items-center">
          <div className={`
            w-16 h-16 rounded-full flex items-center justify-center mb-4
            ${dragActive ? 'bg-blue-100' : 'bg-gray-100'}
          `}>
            {uploadMode === 'folder' ? (
              <Folder className={`w-8 h-8 ${dragActive ? 'text-blue-500' : 'text-gray-400'}`} />
            ) : (
              <Upload className={`w-8 h-8 ${dragActive ? 'text-blue-500' : 'text-gray-400'}`} />
            )}
          </div>

          <p className="text-lg font-medium text-gray-700 mb-1">
            {dragActive 
              ? 'Drop your files here' 
              : uploadMode === 'folder'
                ? 'Drag & drop your 10X folder'
                : 'Drag & drop your scRNA-seq file'}
          </p>
          <p className="text-sm text-gray-500 mb-4">
            or click to browse
          </p>

          {uploadMode === 'file' ? (
            <div className="flex flex-wrap gap-2 justify-center">
              {['.h5ad', '.csv', '.tsv', '.h5'].map((ext) => (
                <span key={ext} className="px-2 py-1 bg-gray-100 rounded text-xs text-gray-600 font-mono">
                  {ext}
                </span>
              ))}
            </div>
          ) : (
            <div className="text-sm text-gray-500">
              <p className="font-medium mb-1">Required 10X files:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {['matrix.mtx.gz', 'features.tsv.gz', 'barcodes.tsv.gz'].map((file) => (
                  <span key={file} className="px-2 py-1 bg-gray-100 rounded text-xs text-gray-600 font-mono">
                    {file}
                  </span>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-gray-400 mt-4">
            Maximum size: {uploadMode === 'folder' ? '1GB' : '500MB'}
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
          <h3 className="text-sm font-semibold text-gray-600 mb-3">Uploaded Datasets</h3>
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
                    {formatFileSize(file.size)} • {file.format || 'Dataset'}
                  </p>
                </div>
                <CheckCircle className="w-5 h-5 text-green-500" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sample data option */}
      <div className="mt-6 p-4 bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg border border-purple-200">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <Database className="w-5 h-5 text-purple-600" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-gray-800 mb-1">Don't have data yet?</p>
            <p className="text-xs text-gray-600 mb-3">
              Try CellChat with our sample PBMC dataset (~10,000 cells from human peripheral blood)
            </p>
            <button 
              onClick={onLoadSample}
              disabled={isLoadingSample}
              className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoadingSample ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading sample...
                </>
              ) : (
                <>
                  <Database className="w-4 h-4" />
                  Load Sample PBMC Dataset
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FileUpload;