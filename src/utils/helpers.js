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
    const validExtensions = ['.h5ad', '.csv', '.tsv', '.mtx', '.h5'];
    return validExtensions.some(ext => filename.toLowerCase().endsWith(ext));
  }
  
  /**
   * Get file extension
   */
  export function getFileExtension(filename) {
    return filename.slice(((filename.lastIndexOf('.') - 1) >>> 0) + 2);
  }