import axios from 'axios';

const uploadToBackend = async (selectedFile) => {
  const formData = new FormData();
  formData.append('file', selectedFile); // Key must match 'IFormFile file' in C#

  try {
    const response = await axios.post('https://posera-backend.runasp.net/api/cloudinary/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    
    console.log("Cloudinary Image URL:", response.data.url);
    alert("Upload Successful!");
  } catch (err) {
    console.error("Upload error", err);
  }
};