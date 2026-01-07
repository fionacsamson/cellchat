// src/utils/helpers.js

/**
 * Format file size from bytes to human readable string
 */
export function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    if (!bytes) return 'Unknown size';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
  
  /**
   * Format timestamp to readable time
   */
  export function formatTime(date) {
    if (!date) return '';
    
    const d = date instanceof Date ? date : new Date(date);
    
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(d);
  }
  
  /**
   * Format date to readable string
   */
  export function formatDate(date) {
    if (!date) return '';
    
    const d = date instanceof Date ? date : new Date(date);
    
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(d);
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
    const validExtensions = ['.h5ad', '.csv', '.tsv', '.mtx', '.h5', '.gz'];
    return validExtensions.some(ext => filename.toLowerCase().endsWith(ext));
  }
  
  /**
   * Check if file is a 10X Genomics file
   */
  export function is10XFile(filename) {
    const lowerName = filename.toLowerCase();
    const valid10XPatterns = [
      'matrix.mtx.gz',
      'features.tsv.gz',
      'genes.tsv.gz',
      'barcodes.tsv.gz'
    ];
    return valid10XPatterns.some(pattern => lowerName.includes(pattern));
  }
  
  /**
   * Get file extension
   */
  export function getFileExtension(filename) {
    if (!filename) return '';
    return filename.slice(((filename.lastIndexOf('.') - 1) >>> 0) + 2);
  }
  
  /**
   * Truncate string with ellipsis
   */
  export function truncate(str, maxLength = 50) {
    if (!str) return '';
    if (str.length <= maxLength) return str;
    return str.slice(0, maxLength - 3) + '...';
  }
  
  /**
   * Debounce function
   */
  export function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }
  
  /**
   * Sleep utility for async operations
   */
  export function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }