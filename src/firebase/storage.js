// src/firebase/storage.js
import { 
    ref, 
    uploadBytesResumable, 
    getDownloadURL, 
    deleteObject,
    listAll
  } from 'firebase/storage';
  import { storage } from './config';
  
  /**
   * Upload a file with progress tracking
   */
  export function uploadFile(userId, file, onProgress) {
    return new Promise((resolve, reject) => {
      // Create storage path: users/{userId}/datasets/{timestamp}_{filename}
      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
      const path = `users/${userId}/datasets/${timestamp}_${safeName}`;
      const storageRef = ref(storage, path);
      
      const uploadTask = uploadBytesResumable(storageRef, file);
      
      uploadTask.on('state_changed',
        (snapshot) => {
          // Track progress
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          if (onProgress) {
            onProgress(Math.round(progress));
          }
        },
        (error) => {
          // Handle errors
          console.error('Upload error:', error);
          reject(error);
        },
        async () => {
          // Upload complete
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            resolve({
              path,
              downloadURL,
              name: file.name,
              size: file.size,
              type: file.type,
              uploadedAt: new Date()
            });
          } catch (error) {
            reject(error);
          }
        }
      );
    });
  }
  
  /**
   * Upload multiple 10X files and return combined metadata
   */
  export function upload10XFiles(userId, files, onProgress) {
    return new Promise(async (resolve, reject) => {
      try {
        const timestamp = Date.now();
        const folderPath = `users/${userId}/datasets/10x_${timestamp}`;
        
        let totalUploaded = 0;
        const totalSize = files.reduce((sum, f) => sum + f.size, 0);
        const fileProgress = {};
        
        const uploadedFiles = [];
        
        for (const file of files) {
          const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
          const path = `${folderPath}/${safeName}`;
          const storageRef = ref(storage, path);
          
          await new Promise((resolveFile, rejectFile) => {
            const uploadTask = uploadBytesResumable(storageRef, file);
            
            uploadTask.on('state_changed',
              (snapshot) => {
                // Track progress for this file
                const prevUploaded = fileProgress[file.name] || 0;
                fileProgress[file.name] = snapshot.bytesTransferred;
                
                // Calculate total progress
                const currentTotal = Object.values(fileProgress).reduce((sum, v) => sum + v, 0);
                const progress = (currentTotal / totalSize) * 100;
                
                if (onProgress) {
                  onProgress(Math.round(progress));
                }
              },
              (error) => {
                console.error(`Upload error for ${file.name}:`, error);
                rejectFile(error);
              },
              async () => {
                try {
                  const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                  uploadedFiles.push({
                    name: file.name,
                    path,
                    downloadURL,
                    size: file.size
                  });
                  resolveFile();
                } catch (error) {
                  rejectFile(error);
                }
              }
            );
          });
        }
        
        resolve({
          folderPath,
          files: uploadedFiles,
          totalSize,
          format: '10x',
          uploadedAt: new Date()
        });
        
      } catch (error) {
        reject(error);
      }
    });
  }
  
  /**
   * Get download URL for a file
   */
  export async function getFileURL(path) {
    const storageRef = ref(storage, path);
    return await getDownloadURL(storageRef);
  }
  
  /**
   * Delete a file
   */
  export async function deleteFile(path) {
    const storageRef = ref(storage, path);
    await deleteObject(storageRef);
  }
  
  /**
   * List all files for a user
   */
  export async function listUserFiles(userId) {
    const listRef = ref(storage, `users/${userId}/datasets`);
    const result = await listAll(listRef);
    
    const files = await Promise.all(
      result.items.map(async (itemRef) => {
        const url = await getDownloadURL(itemRef);
        return {
          name: itemRef.name,
          path: itemRef.fullPath,
          url
        };
      })
    );
    
    return files;
  }
  
  /**
   * Upload analysis result (plot image, etc.)
   */
  export async function uploadAnalysisResult(userId, datasetId, resultType, blob) {
    const timestamp = Date.now();
    const path = `users/${userId}/results/${datasetId}/${resultType}_${timestamp}.png`;
    const storageRef = ref(storage, path);
    
    await uploadBytesResumable(storageRef, blob);
    const downloadURL = await getDownloadURL(storageRef);
    
    return { path, downloadURL };
  }