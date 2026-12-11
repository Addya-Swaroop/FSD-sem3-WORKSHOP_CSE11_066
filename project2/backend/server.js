import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import userRoutes from './routes/userRoutes.js';

const app = express();
app.listen(3000, () => {
  console.log('Server is running on port 3000');
});

app.get('/api/employees', (req, res) => {
  res.send('employee management system');
});
app.post('/api/employees', (req, res) => {
  res.send('add employee');
});