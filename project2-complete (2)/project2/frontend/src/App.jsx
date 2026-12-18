import React, { useState, useEffect } from 'react';
import API from './api';
import './App.css';

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('hrms_user')));
  const [isRegister, setIsRegister] = useState(false);
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', role: 'Admin', department: 'IT', designation: 'Developer', salary: 50000 });
  const [tab, setTab] = useState('dashboard');

  const [stats, setStats] = useState({ totalEmployees: 0, presentToday: 0, absentToday: 0, pendingLeaves: 0, monthlyPayroll: 0, deptStats: [] });
  const [employees, setEmployees] = useState([]);
  const [empSearch, setEmpSearch] = useState('');
  const [empForm, setEmpForm] = useState({ name: '', email: '', phone: '', department: 'IT', designation: '', salary: 40000, status: 'Active' });
  const [departments, setDepartments] = useState([]);
  const [deptForm, setDeptForm] = useState({ name: '', description: '' });
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [leaveForm, setLeaveForm] = useState({ leaveType: 'Casual', startDate: '', endDate: '', reason: '' });
  const [payroll, setPayroll] = useState([]);
  const [payMonth, setPayMonth] = useState('2026-12');
  const [msg, setMsg] = useState('');

  const notify = (text) => { setMsg(text); setTimeout(() => setMsg(''), 3000); };

  const loadAll = async () => {
    try {
      const [dRes, eRes, depRes, aRes, lRes, pRes] = await Promise.all([
        API.get('/dashboard'),
        API.get(`/employees?search=${empSearch}`),
        API.get('/departments'),
        API.get('/attendance'),
        API.get('/leaves'),
        API.get('/payroll')
      ]);
      setStats(dRes.data);
      setEmployees(eRes.data);
      setDepartments(depRes.data);
      setAttendance(aRes.data);
      setLeaves(lRes.data);
      setPayroll(pRes.data);
    } catch (err) {
      if (err.response?.status === 401) handleLogout();
    }
  };

  useEffect(() => {
    if (user) loadAll();
  }, [user, empSearch]);

  const handleAuth = async (e) => {
    e.preventDefault();
    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login';
      const { data } = await API.post(endpoint, authForm);
      localStorage.setItem('hrms_token', data.token);
      localStorage.setItem('hrms_user', JSON.stringify(data.user));
      setUser(data.user);
    } catch (err) {
      notify(err.response?.data?.message || 'Authentication failed');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('hrms_token');
    localStorage.removeItem('hrms_user');
    setUser(null);
  };

  const addEmployee = async (e) => {
    e.preventDefault();
    await API.post('/employees', empForm);
    setEmpForm({ name: '', email: '', phone: '', department: 'IT', designation: '', salary: 40000, status: 'Active' });
    notify('Employee added');
    loadAll();
  };

  const deleteEmployee = async (id) => {
    await API.delete(`/employees/${id}`);
    notify('Employee deleted');
    loadAll();
  };

  const addDepartment = async (e) => {
    e.preventDefault();
    await API.post('/departments', deptForm);
    setDeptForm({ name: '', description: '' });
    notify('Department created');
    loadAll();
  };

  const handleAttendance = async (type) => {
    try {
      await API.post(`/attendance/${type}`);
      notify(`Checked ${type === 'checkin' ? 'in' : 'out'} successfully`);
      loadAll();
    } catch (err) {
      notify(err.response?.data?.message || 'Action failed');
    }
  };

  const applyLeave = async (e) => {
    e.preventDefault();
    await API.post('/leaves', leaveForm);
    setLeaveForm({ leaveType: 'Casual', startDate: '', endDate: '', reason: '' });
    notify('Leave submitted');
    loadAll();
  };

  const updateLeave = async (id, status) => {
    await API.put(`/leaves/${id}/status`, { status });
    notify(`Leave ${status}`);
    loadAll();
  };

  const generatePayroll = async () => {
    await API.post('/payroll/generate', { month: payMonth });
    notify(`Payroll generated for ${payMonth}`);
    loadAll();
  };

  if (!user) {
    return (
      <div className="auth-container">
        <form className="auth-card" onSubmit={handleAuth}>
          <h2>HRMS Portal — {isRegister ? 'Register' : 'Login'}</h2>
          {msg && <p className="banner">{msg}</p>}
          {isRegister && (
            <>
              <input placeholder="Full Name" required value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} />
              <select value={authForm.role} onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}>
                <option value="Admin">Admin / HR</option>
                <option value="Manager">Manager</option>
                <option value="Employee">Employee</option>
              </select>
              <input placeholder="Department (e.g. IT)" value={authForm.department} onChange={(e) => setAuthForm({ ...authForm, department: e.target.value })} />
              <input placeholder="Designation" value={authForm.designation} onChange={(e) => setAuthForm({ ...authForm, designation: e.target.value })} />
            </>
          )}
          <input type="email" placeholder="Email" required value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
          <input type="password" placeholder="Password" required value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
          <button type="submit">{isRegister ? 'Create Account' : 'Sign In'}</button>
          <p className="switch-link" onClick={() => setIsRegister(!isRegister)}>
            {isRegister ? 'Already registered? Login' : 'Need an account? Register'}
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <h3>HRMS System</h3>
        <div className="user-badge">{user.name} ({user.role})</div>
        {['dashboard', 'employees', 'departments', 'attendance', 'leaves', 'payroll'].map((item) => (
          <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>
            {item.toUpperCase()}
          </button>
        ))}
        <button className="logout" onClick={handleLogout}>LOGOUT</button>
      </aside>

      <main className="content">
        {msg && <div className="banner">{msg}</div>}

        {tab === 'dashboard' && (
          <div>
            <h2>Executive Overview</h2>
            <div className="kpi-grid">
              <div className="card"><span>Total Employees</span><strong>{stats.totalEmployees}</strong></div>
              <div className="card"><span>Present Today</span><strong>{stats.presentToday}</strong></div>
              <div className="card"><span>Absent Today</span><strong>{stats.absentToday}</strong></div>
              <div className="card"><span>Pending Leaves</span><strong>{stats.pendingLeaves}</strong></div>
              <div className="card"><span>Total Payroll</span><strong>₹{stats.monthlyPayroll.toLocaleString()}</strong></div>
            </div>
            <h3>Department Headcount</h3>
            <div className="bar-chart">
              {stats.deptStats.map((d) => (
                <div key={d._id} className="bar-row">
                  <span>{d._id}</span>
                  <div className="bar-fill" style={{ width: `${Math.min(100, d.count * 20)}%` }}>{d.count}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'employees' && (
          <div>
            <h2>Employee Directory</h2>
            <input className="search" placeholder="Search by name or ID..." value={empSearch} onChange={(e) => setEmpSearch(e.target.value)} />
            {user.role === 'Admin' && (
              <form className="inline-form" onSubmit={addEmployee}>
                <input placeholder="Name" required value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} />
                <input placeholder="Email" required value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} />
                <input placeholder="Department" required value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })} />
                <input placeholder="Designation" required value={empForm.designation} onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })} />
                <input type="number" placeholder="Salary" required value={empForm.salary} onChange={(e) => setEmpForm({ ...empForm, salary: e.target.value })} />
                <button type="submit">Add Employee</button>
              </form>
            )}
            <table>
              <thead><tr><th>ID</th><th>Name</th><th>Dept</th><th>Role</th><th>Salary</th><th>Status</th>{user.role === 'Admin' && <th>Action</th>}</tr></thead>
              <tbody>
                {employees.map((e) => (
                  <tr key={e._id}>
                    <td>{e.employeeId}</td><td>{e.name}</td><td>{e.department}</td><td>{e.designation}</td><td>₹{e.salary}</td><td>{e.status}</td>
                    {user.role === 'Admin' && <td><button className="danger" onClick={() => deleteEmployee(e._id)}>Delete</button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'departments' && (
          <div>
            <h2>Departments</h2>
            {user.role === 'Admin' && (
              <form className="inline-form" onSubmit={addDepartment}>
                <input placeholder="Department Name" required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} />
                <input placeholder="Description" value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })} />
                <button type="submit">Create Department</button>
              </form>
            )}
            <table>
              <thead><tr><th>Department</th><th>Description</th></tr></thead>
              <tbody>
                {departments.map((d) => <tr key={d._id}><td>{d.name}</td><td>{d.description}</td></tr>)}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'attendance' && (
          <div>
            <h2>Attendance Tracker</h2>
            <div className="action-row">
              <button onClick={() => handleAttendance('checkin')}>Check In</button>
              <button onClick={() => handleAttendance('checkout')}>Check Out</button>
            </div>
            <table>
              <thead><tr><th>Employee</th><th>Date</th><th>Check-In</th><th>Check-Out</th><th>Hours</th><th>Status</th></tr></thead>
              <tbody>
                {attendance.map((a) => (
                  <tr key={a._id}>
                    <td>{a.employee?.name}</td>
                    <td>{a.date}</td>
                    <td>{a.checkIn ? new Date(a.checkIn).toLocaleTimeString() : '-'}</td>
                    <td>{a.checkOut ? new Date(a.checkOut).toLocaleTimeString() : '-'}</td>
                    <td>{a.workingHours} hrs</td>
                    <td>{a.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'leaves' && (
          <div>
            <h2>Leave Management</h2>
            <form className="inline-form" onSubmit={applyLeave}>
              <select value={leaveForm.leaveType} onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}>
                <option value="Casual">Casual Leave</option>
                <option value="Sick">Sick Leave</option>
                <option value="Earned">Earned Leave</option>
              </select>
              <input type="date" required value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} />
              <input type="date" required value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} />
              <input placeholder="Reason" required value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
              <button type="submit">Apply Leave</button>
            </form>
            <table>
              <thead><tr><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th>{user.role !== 'Employee' && <th>Approval</th>}</tr></thead>
              <tbody>
                {leaves.map((l) => (
                  <tr key={l._id}>
                    <td>{l.employee?.name}</td>
                    <td>{l.leaveType}</td>
                    <td>{new Date(l.startDate).toLocaleDateString()} - {new Date(l.endDate).toLocaleDateString()}</td>
                    <td>{l.days}</td>
                    <td>{l.reason}</td>
                    <td>{l.status}</td>
                    {user.role !== 'Employee' && (
                      <td>
                        {l.status === 'Pending' && (
                          <>
                            <button onClick={() => updateLeave(l._id, 'Approved')}>Approve</button>
                            <button className="danger" onClick={() => updateLeave(l._id, 'Rejected')}>Reject</button>
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'payroll' && (
          <div>
            <h2>Payroll & Salary Slips</h2>
            {user.role === 'Admin' && (
              <div className="action-row">
                <input type="month" value={payMonth} onChange={(e) => setPayMonth(e.target.value)} />
                <button onClick={generatePayroll}>Run Monthly Payroll</button>
              </div>
            )}
            <table>
              <thead><tr><th>Employee</th><th>Month</th><th>Basic</th><th>Allowances (20%)</th><th>Deductions (8%)</th><th>Net Pay</th></tr></thead>
              <tbody>
                {payroll.map((p) => (
                  <tr key={p._id}>
                    <td>{p.employee?.name} ({p.employee?.employeeId})</td>
                    <td>{p.month}</td>
                    <td>₹{p.basicSalary}</td>
                    <td>₹{p.allowances}</td>
                    <td>₹{p.deductions}</td>
                    <td><strong>₹{p.netPay}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
