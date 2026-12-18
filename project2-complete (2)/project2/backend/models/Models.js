const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['Admin', 'Manager', 'Employee'], default: 'Employee' },
  employeeRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' }
}, { timestamps: true });

const departmentSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: String,
  manager: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }
}, { timestamps: true });

const employeeSchema = new mongoose.Schema({
  employeeId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: String,
  department: { type: String, required: true },
  designation: { type: String, required: true },
  joiningDate: { type: Date, default: Date.now },
  salary: { type: Number, required: true, default: 30000 },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
  leaveBalance: {
    Casual: { type: Number, default: 12 },
    Sick: { type: Number, default: 10 },
    Earned: { type: Number, default: 15 }
  }
}, { timestamps: true });

const attendanceSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  date: { type: String, required: true },
  checkIn: Date,
  checkOut: Date,
  workingHours: { type: Number, default: 0 },
  status: { type: String, enum: ['Present', 'Absent', 'Half-Day'], default: 'Present' }
}, { timestamps: true });

const leaveSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  leaveType: { type: String, enum: ['Casual', 'Sick', 'Earned'], required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  days: { type: Number, required: true },
  reason: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' }
}, { timestamps: true });

const payrollSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  month: { type: String, required: true },
  basicSalary: Number,
  allowances: Number,
  deductions: Number,
  netPay: Number,
  status: { type: String, enum: ['Paid', 'Pending'], default: 'Paid' }
}, { timestamps: true });

module.exports = {
  User: mongoose.model('User', userSchema),
  Department: mongoose.model('Department', departmentSchema),
  Employee: mongoose.model('Employee', employeeSchema),
  Attendance: mongoose.model('Attendance', attendanceSchema),
  Leave: mongoose.model('Leave', leaveSchema),
  Payroll: mongoose.model('Payroll', payrollSchema)
};
