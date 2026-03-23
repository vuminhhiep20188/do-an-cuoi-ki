// Script import sản phẩm từ Excel lên API backend
const XLSX = require('xlsx');
const axios = require('axios');
const path = require('path');

// Đường dẫn file Excel
const excelPath = path.join(__dirname, '../../..', 'san_pham_nuoc_hoa (1).xlsx');

// Đọc file Excel
const workbook = XLSX.readFile(excelPath);
const sheetName = workbook.SheetNames[0];
const sheet = workbook.Sheets[sheetName];
const products = XLSX.utils.sheet_to_json(sheet);

// URL API backend (cần chỉnh lại cho đúng endpoint)
const API_URL = 'http://localhost:3000/api/products'; // Thay đổi nếu cần

async function importProducts() {
  for (const product of products) {
    try {
      const res = await axios.post(API_URL, product);
      console.log('Đã import:', product.name || product.ten || product);
    } catch (err) {
      console.error('Lỗi import:', product.name || product.ten || product, err.response?.data || err.message);
    }
  }
}

importProducts();
