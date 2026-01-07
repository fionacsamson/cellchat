/**
 * Format file size from bytes to human readable string
 */
export function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
  
  /**
   * Format timestamp to readable time
   */
  export function formatTime(date) {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(date);
  }
  
  /**
   * Generate unique ID
   */
  export function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
  
  /**
 * Validate scRNA-seq file types
 */
export function isValidScRNAFile(filename) {
    const validExtensions = [
      '.h5ad', 
      '.csv', 
      '.tsv', 
      '.mtx', 
      '.h5',
      '.gz',           // Compressed files (e.g., .fastq.gz, .csv.gz)
      '.fastq',        // Raw sequencing data
      '.fq',           // Alternative fastq extension
      '.rds',          // R data files
      '.rdata',        // R data files
      '.rda',          // R data files
      '.loom',         // Loom format
      '.zarr',         // Zarr format
      '.txt'           // Text files (sometimes used for count matrices)
    ];
    
    const lowerName = filename.toLowerCase();
    
    // Check for standard extensions
    if (validExtensions.some(ext => lowerName.endsWith(ext))) {
      return true;
    }
    
    // Check for double extensions like .fastq.gz
    if (lowerName.endsWith('.fastq.gz') || lowerName.endsWith('.fq.gz')) {
      return true;
    }
    
    // Allow files with no extension (for RDS files without extension)
    // Check if filename has no dot or only has a dot at the start (hidden file)
    const lastDotIndex = filename.lastIndexOf('.');
    if (lastDotIndex === -1 || lastDotIndex === 0) {
      return true;  // No extension - allow it
    }
    
    return false;
  }
  
  /**
   * Get file extension
   */
  export function getFileExtension(filename) {
    return filename.slice(((filename.lastIndexOf('.') - 1) >>> 0) + 2);
  }