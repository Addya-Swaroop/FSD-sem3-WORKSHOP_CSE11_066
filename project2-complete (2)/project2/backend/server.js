require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { User, Department, Employee, Attendance, Leave, Payroll } = require('./models/Models');
const { createToken, hashPassword, comparePassword, protect, authorize } = require('./middleware/auth');

connectDB();
const app = express();
app.use(cors());
app.use(express.json());

// --- MODULE 1: AUTHENTICATION ---
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role, department, designation, salary } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'Missing fields' });

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'Email already registered' });

    const empCount = await Employee.countDocuments();
    const employee = await Employee.create({
      employeeId: `EMP${101 + empCount}`,
      name,
      email,
      department: department || 'General',
      designation: designation || 'Associate',
      salary: salary || 35000
    });

    const user = await User.create({
      name,
      email,
      password: hashPassword(password),
      role: role || 'Employee',
      employeeRef: employee._id
    });

    const token = createToken({ id: user._id, role: user.role, employeeRef: employee._id });
    res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role, employeeRef: employee._id } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !comparePassword(password, user.password)) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = createToken({ id: user._id, role: user.role, employeeRef: user.employeeRef });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role, employeeRef: user.employeeRef } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// --- MODULE 2: EMPLOYEE MANAGEMENT ---
app.get('/api/employees', protect, async (req, res) => {
  const { search, department, status } = req.query;
  const query = {};
  if (search) query.$or = [{ name: new RegExp(search, 'i') }, { employeeId: new RegExp(search, 'i') }];
  if (department) query.department = department;
  if (status) query.status = status;
  const employees = await Employee.find(query).sort({ createdAt: -1 });
  res.json(employees);
});

app.post('/api/employees', protect, authorize('Admin'), async (req, res) => {
  try {
    const count = await Employee.countDocuments();
    const emp = await Employee.create({ employeeId: `EMP${101 + count}`, ...req.body });
    res.status(201).json(emp);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.put('/api/employees/:id', protect, authorize('Admin'), async (req, res) => {
  const updated = await Employee.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json(updated);
});

app.delete('/api/employees/:id', protect, authorize('Admin'), async (req, res) => {
  await Employee.findByIdAndDelete(req.params.id);
  res.json({ message: 'Employee deleted' });
});

// --- MODULE 3: DEPARTMENT MANAGEMENT ---
app.get('/api/departments', protect, async (req, res) => {
  const depts = await Department.find().populate('manager', 'name employeeId');
  res.json(depts);
});

app.post('/api/departments', protect, authorize('Admin'), async (req, res) => {
  try {
    const dept = await Department.create(req.body);
    res.status(201).json(dept);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.put('/api/departments/:id', protect, authorize('Admin'), async (req, res) => {
  const dept = await Department.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json(dept);
});

// --- MODULE 4: ATTENDANCE MANAGEMENT ---
app.post('/api/attendance/checkin', protect, async (req, res) => {
  const empId = req.body.employeeId || req.user.employeeRef;
  const today = new Date().toISOString().split('T')[0];

  const existing = await Attendance.findOne({ employee: empId, date: today });
  if (existing) return res.status(400).json({ message: 'Already checked in today' });

  const record = await Attendance.create({ employee: empId, date: today, checkIn: new Date(), status: 'Present' });
  res.status(201).json(record);
});

app.post('/api/attendance/checkout', protect, async (req, res) => {
  const empId = req.body.employeeId || req.user.employeeRef;
  const today = new Date().toISOString().split('T')[0];

  const record = await Attendance.findOne({ employee: empId, date: today });
  if (!record) return res.status(404).json({ message: 'No check-in found for today' });

  record.checkOut = new Date();
  record.workingHours = Number(((record.checkOut - record.checkIn) / 3600000).toFixed(2));
  await record.save();
  res.json(record);
});

app.get('/api/attendance', protect, async (req, res) => {
  const filter = req.user.role === 'Employee' ? { employee: req.user.employeeRef } : {};
  const records = await Attendance.find(filter).populate('employee', 'name employeeId department').sort({ date: -1 });
  res.json(records);
});

// --- MODULE 5: LEAVE MANAGEMENT ---
app.post('/api/leaves', protect, async (req, res) => {
  try {
    const { leaveType, startDate, endDate, reason } = req.body;
    const empId = req.body.employeeId || req.user.employeeRef;
    const days = Math.max(1, Math.ceil((new Date(endDate) - new Date(startDate)) / 86400000) + 1);

    const leave = await Leave.create({ employee: empId, leaveType, startDate, endDate, days, reason });
    res.status(201).json(leave);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.get('/api/leaves', protect, async (req, res) => {
  const filter = req.user.role === 'Employee' ? { employee: req.user.employeeRef } : {};
  const leaves = await Leave.find(filter).populate('employee', 'name employeeId department leaveBalance').sort({ createdAt: -1 });
  res.json(leaves);
});

app.put('/api/leaves/:id/status', protect, authorize('Admin', 'Manager'), async (req, res) => {
  const { status } = req.body;
  const leave = await Leave.findByIdAndUpdate(req.params.id, { status }, { new: true });

  if (status === 'Approved' && leave) {
    const emp = await Employee.findById(leave.employee);
    if (emp && emp.leaveBalance[leave.leaveType] >= leave.days) {
      emp.leaveBalance[leave.leaveType] -= leave.days;
      await emp.save();
    }
  }
  res.json(leave);
});

// --- MODULE 6: PAYROLL MANAGEMENT ---
app.get('/api/payroll', protect, async (req, res) => {
  const filter = req.user.role === 'Employee' ? { employee: req.user.employeeRef } : {};
  const records = await Payroll.find(filter).populate('employee', 'name employeeId department designation').sort({ month: -1 });
  res.json(records);
});

app.post('/api/payroll/generate', protect, authorize('Admin'), async (req, res) => {
  const { month } = req.body;
  const employees = await Employee.find({ status: 'Active' });
  const generated = [];

  for (const emp of employees) {
    const basicSalary = emp.salary;
    const allowances = Math.round(basicSalary * 0.2);
    const deductions = Math.round(basicSalary * 0.08);
    const netPay = basicSalary + allowances - deductions;

    const slip = await Payroll.findOneAndUpdate(
      { employee: emp._id, month },
      { basicSalary, allowances, deductions, netPay, status: 'Paid' },
      { upsert: true, new: true }
    );
    generated.push(slip);
  }
  res.status(201).json(generated);
});

// --- MODULE 7: DASHBOARD ANALYTICS ---
app.get('/api/dashboard', protect, async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const totalEmployees = await Employee.countDocuments();
  const activeEmployees = await Employee.countDocuments({ status: 'Active' });
  const presentToday = await Attendance.countDocuments({ date: today });
  const pendingLeaves = await Leave.countDocuments({ status: 'Pending' });

  const deptStats = await Employee.aggregate([
    { $group: { _id: '$department', count: { $sum: 1 } } }
  ]);

  const payrollAgg = await Payroll.aggregate([
    { $group: { _id: null, totalPayout: { $sum: '$netPay' } } }
  ]);

  res.json({
    totalEmployees,
    activeEmployees,
    presentToday,
    absentToday: Math.max(0, activeEmployees - presentToday),
    pendingLeaves,
    monthlyPayroll: payrollAgg[0]?.totalPayout || 0,
    deptStats
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
