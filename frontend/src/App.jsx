
import { useState, useEffect } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import "./App.css";

const API_URL = `${
  import.meta.env.VITE_API_URL || "http://127.0.0.1:3001"
}/api`;
const TOKEN_KEY = "studentHubToken";

const emptyForm = {
  name: "",
  rollNumber: "",
  email: "",
  python: "",
  dbms: ""
};

function App() {
  const [token, setToken] = useState(localStorage.getItem(TOKEN_KEY) || "");
  const [user, setUser] = useState(null);
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentPage, setStudentPage] = useState("home");

  const [admissionNumber, setAdmissionNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);

  const authConfig = {
    headers: { Authorization: `Bearer ${token}` }
  };

  // Verify an existing login session
  useEffect(() => {
    const verifySession = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await axios.get(
          `${API_URL}/auth/me`,
          authConfig
        );
        setUser(response.data);
      } catch (error) {
        localStorage.removeItem(TOKEN_KEY);
        setToken("");
        setUser(null);
        setMessage("Your session expired. Please login again.");
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, []);

  // Load data according to the logged-in role
  useEffect(() => {
    if (!user || !token) return;

    const loadData = async () => {
      setLoading(true);

      try {
        if (user.role === "admin") {
          const response = await axios.get(
            `${API_URL}/students`,
            authConfig
          );

          setStudents(response.data.data || []);
        } else {
          const response = await axios.get(
            `${API_URL}/students/me`,
            authConfig
          );

          setSelectedStudent(response.data.data);
        }
      } catch (error) {
        setMessage(
          error.response?.data?.message || "Unable to load your data."
        );
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [user, token]);

  // Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoginLoading(true);

    try {
      const response = await axios.post(`${API_URL}/auth/login`, {
        admissionNumber: admissionNumber.trim(),
        password
      });

      const receivedToken = response.data.token;

      localStorage.setItem(TOKEN_KEY, receivedToken);
      setToken(receivedToken);
      setUser(response.data.user);
      setPassword("");
      setMessage("Login successful!");
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to login. Check your backend."
      );
    } finally {
      setLoginLoading(false);
    }
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setUser(null);
    setStudents([]);
    setSelectedStudent(null);
    setStudentPage("home");
    setAdmissionNumber("");
    setPassword("");
    setForm(emptyForm);
    setEditingId(null);
    setMessage("You have logged out successfully.");
  };

  // Fetch all students (admin)
  const fetchStudents = async () => {
    try {
      const response = await axios.get(
        `${API_URL}/students`,
        authConfig
      );
      setStudents(response.data.data || []);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to load students."
      );
    }
  };

  // Dashboard calculations
  const totalStudents = students.length;

  const activeStudents = students.filter(
    (student) => student.isActive === true
  ).length;

  const allMarks = students.flatMap(
    (student) =>
      (student.marks || []).map((mark) => Number(mark.score) || 0)
  );

  const averageMarks = allMarks.length
    ? (
        allMarks.reduce((total, mark) => total + mark, 0) /
        allMarks.length
      ).toFixed(2)
    : "0.00";

  const getStudentTotal = (student) =>
    (student.marks || []).reduce(
      (total, mark) => total + (Number(mark.score) || 0),
      0
    );

  const getStudentAverage = (student) => {
    const marks = student.marks || [];
    if (!marks.length) return "0.00";
    return (getStudentTotal(student) / marks.length).toFixed(2);
  };

  // Form input changes
  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // Add or update student
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    const studentData = {
      name: form.name.trim(),
      rollNumber: form.rollNumber.trim(),
      email: form.email.trim(),
      marks: [
        { subject: "Python", score: Number(form.python) },
        { subject: "DBMS", score: Number(form.dbms) }
      ]
    };

    try {
      if (editingId) {
        await axios.put(
          `${API_URL}/students/${editingId}`,
          studentData,
          authConfig
        );
        setMessage("Student updated successfully!");
      } else {
        await axios.post(
          `${API_URL}/students`,
          studentData,
          authConfig
        );
        setMessage("Student added successfully!");
      }

      setForm(emptyForm);
      setEditingId(null);
      setSelectedStudent(null);
      await fetchStudents();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to save student."
      );
    }
  };

  // Edit student
  const editStudent = (student) => {
    const marks = student.marks || [];

    setEditingId(student._id);
    setForm({
      name: student.name || "",
      rollNumber: student.rollNumber || "",
      email: student.email || "",
      python: marks.find((m) => m.subject === "Python")?.score ?? "",
      dbms: marks.find((m) => m.subject === "DBMS")?.score ?? ""
    });

    setSelectedStudent(null);
    document.getElementById("student-form")?.scrollIntoView({
      behavior: "smooth"
    });
  };

  // Delete student
  const deleteStudent = async (id) => {
    if (!window.confirm("Are you sure you want to delete this student?")) {
      return;
    }

    try {
      await axios.delete(`${API_URL}/students/${id}`, authConfig);
      setMessage("Student deleted successfully!");

      if (selectedStudent?._id === id) {
        setSelectedStudent(null);
      }

      if (editingId === id) {
        setEditingId(null);
        setForm(emptyForm);
      }

      await fetchStudents();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to delete student."
      );
    }
  };

  // Cancel edit
  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
  };

  // View student profile
  const viewStudent = (student) => {
    setSelectedStudent(student);

    setTimeout(() => {
      document.getElementById("student-profile")?.scrollIntoView({
        behavior: "smooth"
      });
    }, 100);
  };

  // Assign or reset student password
  const setStudentPassword = async (student) => {
    const newPassword = window.prompt(
      `Enter a new password for ${student.name} (minimum 8 characters):`
    );

    if (newPassword === null) return;

    if (newPassword.length < 8) {
      setMessage("Password must contain at least 8 characters.");
      return;
    }

    try {
      const response = await axios.put(
        `${API_URL}/students/${student._id}/password`,
        { password: newPassword },
        authConfig
      );

      setMessage(response.data.message || "Student password updated.");
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to update password."
      );
    }
  };

  // Export Excel
  const exportToExcel = () => {
    if (!students.length) {
      setMessage("No student records available to export.");
      return;
    }

    const excelData = students.map((student) => ({
      Name: student.name,
      "Roll Number": student.rollNumber,
      Email: student.email,
      "Python Marks":
        student.marks?.find((m) => m.subject === "Python")?.score ?? 0,
      "DBMS Marks":
        student.marks?.find((m) => m.subject === "DBMS")?.score ?? 0,
      "Total Marks": getStudentTotal(student),
      "Average Percentage": getStudentAverage(student) + "%",
      Status: student.isActive ? "Active" : "Inactive"
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Students");
    XLSX.writeFile(workbook, "Student_Records.xlsx");

    setMessage("Excel file exported successfully!");
  };

  // Export PDF
  const exportToPDF = () => {
    if (!students.length) {
      setMessage("No student records available to export.");
      return;
    }

    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("Student Management System", 14, 20);

    doc.setFontSize(11);
    doc.text("Student Academic Report", 14, 30);
    doc.text(`Total Students: ${students.length}`, 14, 36);

    const tableData = students.map((student) => [
      student.name,
      student.rollNumber,
      student.email,
      student.marks?.find((m) => m.subject === "Python")?.score ?? 0,
      student.marks?.find((m) => m.subject === "DBMS")?.score ?? 0,
      getStudentTotal(student),
      getStudentAverage(student) + "%",
      student.isActive ? "Active" : "Inactive"
    ]);

    autoTable(doc, {
      startY: 42,
      head: [[
        "Name", "Roll No.", "Email", "Python",
        "DBMS", "Total", "Average", "Status"
      ]],
      body: tableData,
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [35, 115, 79] },
      theme: "grid",
      margin: { left: 10, right: 10 }
    });

    doc.save("Student_Report.pdf");
    setMessage("PDF report downloaded successfully!");
  };

  // Search students
  const filteredStudents = students.filter((student) => {
    const name = (student.name || "").toLowerCase();
    const roll = (student.rollNumber || "").toLowerCase();
    const searchText = search.toLowerCase();

    return name.includes(searchText) || roll.includes(searchText);
  });

  // Login screen
  if (loading && !user && token) {
    return <div className="loading-screen">Checking your login session...</div>;
  }

  if (!user) {
    return (
      <div className="login-page login-page-redesign">
        <div className="login-shell">
          <section className="login-welcome-panel">
            <div className="login-brand-new">
              <div className="login-logo-new">SH</div>
              <div>
                <h1>StudentHub</h1>
                <span>STUDENT MANAGEMENT PORTAL</span>
              </div>
            </div>

            <div className="login-welcome-copy">
              <span className="login-eyebrow">YOUR CAMPUS, CONNECTED</span>
              <h2>Welcome to a smarter way to manage your academic journey.</h2>
              <p>
                Access your student information, academic records and
                management tools from one secure place.
              </p>
            </div>

            <div className="login-feature-list">
              <div className="login-feature">
                <span className="login-feature-check">✓</span>
                <span>One secure portal for students and administrators</span>
              </div>
              <div className="login-feature">
                <span className="login-feature-check">✓</span>
                <span>Easy access to student profiles and results</span>
              </div>
              <div className="login-feature">
                <span className="login-feature-check">✓</span>
                <span>Your academic information in one place</span>
              </div>
            </div>

            <div className="login-decoration login-decoration-one" />
            <div className="login-decoration login-decoration-two" />
            <div className="login-panel-footer">STUDENTHUB · LEARN. GROW. ACHIEVE.</div>
          </section>

          <section className="login-form-panel">
            <div className="login-form-card">
              <div className="login-mobile-brand">
                <div className="login-logo-new">SH</div>
                <strong>StudentHub</strong>
              </div>

              <span className="login-form-eyebrow">ACCOUNT ACCESS</span>
              <div className="login-heading login-heading-new">
                <h2>Sign in to your account</h2>
                <p>Enter your admission number and password to continue.</p>
              </div>

              {message && (
                <div
  className={`message-box ${
    message.includes("logged out successfully")
      ? "success-message"
      : ""
  }`}
  role="status"
>
  {message}
</div>
              )}

              <form onSubmit={handleLogin} className="login-form-new">
                <div className="form-group">
                  <label htmlFor="admissionNumber">Admission Number</label>
                  <input
                    id="admissionNumber"
                    type="text"
                    placeholder="e.g. STU001"
                    value={admissionNumber}
                    onChange={(e) => setAdmissionNumber(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="loginPassword">Password</label>
                  <div className="password-wrapper">
                    <input
                      id="loginPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      className="show-password"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="primary-btn login-button login-button-new"
                  disabled={loginLoading}
                >
                  {loginLoading ? "Signing in..." : "Sign In"}
                  {!loginLoading && <span aria-hidden="true">→</span>}
                </button>
              </form>

              <div className="login-security-note">
                <span>▣</span>
                <p>Your account is protected. Please do not share your password.</p>
              </div>

              <p className="login-note login-note-new">
                Admin and students can sign in using their assigned credentials.
              </p>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // Student dashboard
  if (user.role === "student") {
    const student = selectedStudent;

    const studentOptions = [
      { id: "profile", title: "Profile", description: "View your personal details", icon: "♙" },
      { id: "class", title: "My Class", description: "Class information", icon: "▤" },
      { id: "attendance", title: "IA Attendance", description: "View attendance information", icon: "✓" },
      { id: "activities", title: "My Activities", description: "Academic activities", icon: "▣" },
      { id: "results", title: "View Result", description: "View your marks and results", icon: "％" }
    ];

    const activeOption = studentOptions.find((option) => option.id === studentPage);

    return (
      <div className="app-layout student-layout">
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-logo">S</div>
            <div>
              <h2>StudentHub</h2>
              <span>Student Portal</span>
            </div>
          </div>

          <div className="sidebar-label">STUDENT MENU</div>
          <nav className="sidebar-nav">
            <button
              type="button"
              className={`nav-link ${studentPage === "home" ? "active" : ""}`}
              onClick={() => setStudentPage("home")}
            >
              <span className="nav-icon">▦</span>
              Dashboard
            </button>
            {studentOptions.map((option) => (
              <button
                type="button"
                key={option.id}
                className={`nav-link ${studentPage === option.id ? "active" : ""}`}
                onClick={() => setStudentPage(option.id)}
              >
                <span className="nav-icon">{option.icon}</span>
                {option.title}
              </button>
            ))}
          </nav>

          <div className="sidebar-bottom">
            <strong>StudentHub</strong>
            <p>Your student portal.</p>
          </div>
        </aside>

        <div className="main-area">
          <header className="topbar">
            <div>
              <span className="topbar-subtitle">STUDENT PORTAL</span>
              <h1>{studentPage === "home" ? "My Dashboard" : activeOption?.title}</h1>
            </div>
            <div className="topbar-right">
              <span>{student?.name || user.name || user.admissionNumber}</span>
              <button className="logout-btn" onClick={handleLogout}>
                Logout
              </button>
            </div>
          </header>

          <main className="content" id="student-dashboard">
            {message && (
              <div className="message-box" role="status">
                {message}
                <button type="button" onClick={() => setMessage("")}>×</button>
              </div>
            )}

            {loading ? (
              <p>Loading your profile...</p>
            ) : !student ? (
              <section className="panel">
                <h2>Profile unavailable</h2>
                <p>Your student profile could not be loaded. Please log out and try again.</p>
              </section>
            ) : studentPage === "home" ? (
              <>
                <section className="welcome-section">
                  <div>
                    <span className="section-eyebrow">WELCOME TO STUDENTHUB</span>
                    <h2>Hello, {student.name}!</h2>
                    <p>Choose one of the five important sections below.</p>
                  </div>
                  <span className="status-badge active-status">
                    {student.isActive ? "Active Student" : "Inactive Student"}
                  </span>
                </section>

                <section className="student-portal-grid">
                  {studentOptions.map((option) => (
                    <button
                      type="button"
                      className="student-portal-card"
                      key={option.id}
                      onClick={() => setStudentPage(option.id)}
                    >
                      <span className="student-portal-icon">{option.icon}</span>
                      <span className="student-portal-card-title">{option.title}</span>
                      <span className="student-portal-card-description">{option.description}</span>
                      <span className="student-portal-open">Open section →</span>
                    </button>
                  ))}
                </section>
              </>
            ) : studentPage === "profile" ? (
              <section className="panel profile-panel">
                <div className="records-heading">
                  <div>
                    <span className="section-eyebrow">MY INFORMATION</span>
                    <h2>My Student Profile</h2>
                    <p>Your personal details.</p>
                  </div>
                  <span className={`status-badge ${student.isActive ? "active-status" : "inactive-status"}`}>
                    {student.isActive ? "Active" : "Inactive"}
                  </span>
                </div>

                <div className="profile-header">
                  <div className="profile-avatar">
                    {(student.name || "S").charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3>{student.name}</h3>
                    <p>{student.rollNumber}</p>
                  </div>
                </div>

                <div className="profile-details">
                  <div className="detail-box">
                    <span>EMAIL ADDRESS</span>
                    <strong>{student.email || "Not available"}</strong>
                  </div>
                  <div className="detail-box">
                    <span>ADMISSION NUMBER</span>
                    <strong>{student.rollNumber}</strong>
                  </div>
                  <div className="detail-box">
                    <span>ACCOUNT STATUS</span>
                    <strong>{student.isActive ? "Active" : "Inactive"}</strong>
                  </div>
                </div>
              </section>
            ) : studentPage === "results" ? (
              <section className="panel profile-panel">
                <div className="records-heading">
                  <div>
                    <span className="section-eyebrow">ACADEMIC PERFORMANCE</span>
                    <h2>My Results</h2>
                    <p>Your marks recorded in StudentHub.</p>
                  </div>
                </div>

                {(student.marks || []).length > 0 ? (
                  <>
                    <div className="academic-grid">
                      {(student.marks || []).map((mark, index) => (
                        <div className="academic-card" key={mark._id || index}>
                          <h3>{mark.subject}</h3>
                          <strong>{mark.score}/100</strong>
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{
                                width: `${Math.min(100, Math.max(0, Number(mark.score) || 0))}%`
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="performance-summary">
                      <div>
                        <span>Total Marks</span>
                        <strong>{getStudentTotal(student)}</strong>
                      </div>
                      <div>
                        <span>Average Percentage</span>
                        <strong>{getStudentAverage(student)}%</strong>
                      </div>
                    </div>
                  </>
                ) : (
                  <p>No marks have been added to your profile yet.</p>
                )}
              </section>
            ) : (
              <section className="panel student-section-card">
                <span className="section-eyebrow">STUDENT SERVICES</span>
                <h2>{activeOption?.title}</h2>
                <p>
                  {studentPage === "class"
                    ? "Class information is not connected to the system yet."
                    : studentPage === "attendance"
                    ? "IA attendance information is not connected to the system yet."
                    : "Academic activity information is not connected to the system yet."}
                </p>
                <p className="student-section-note">
                  This section is displayed in your student portal. Real information will appear here after the related feature is added to the backend.
                </p>
              </section>
            )}

            {studentPage !== "home" && (
              <button
                type="button"
                className="secondary-btn student-home-button"
                onClick={() => setStudentPage("home")}
              >
                ← Back to Dashboard
              </button>
            )}

            <footer className="footer">
              <span>StudentHub Student Portal</span>
              <span>Your academic information</span>
            </footer>
          </main>
        </div>
      </div>
    );
  }

  // Admin dashboard
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">S</div>
          <div>
            <h2>StudentHub</h2>
            <span>Management Portal</span>
          </div>
        </div>

        <div className="sidebar-label">MENU</div>

        <nav className="sidebar-nav">
          <a href="#dashboard" className="nav-link active">
            <span className="nav-icon">▦</span>
            Dashboard
          </a>
          <a href="#student-form" className="nav-link">
            <span className="nav-icon">＋</span>
            Add Student
          </a>
          <a href="#student-records" className="nav-link">
            <span className="nav-icon">▤</span>
            Student Records
          </a>
          <a href="#reports" className="nav-link">
            <span className="nav-icon">⇩</span>
            Reports
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help-icon">✓</div>
          <div>
            <strong>StudentHub</strong>
            <p>Student management made simple.</p>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <span className="topbar-subtitle">ADMINISTRATOR</span>
            <h1>Student Dashboard</h1>
          </div>

          <div className="topbar-right">
            <span className="online-dot" />
            <span>System Online</span>
            <div className="admin-avatar">A</div>
            <button className="logout-btn" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </header>

        <main className="content">
          <section className="welcome-section">
            <div>
              <h2>Welcome back, Admin!</h2>
              <p>Here's what's happening with your students today.</p>
            </div>
            <a href="#student-form" className="primary-link">
              + Add New Student
            </a>
          </section>

          {message && (
  <div
    className={`message-box ${
      /success|successfully|added|updated|deleted/i.test(message)
        ? "success-message"
        : "error-message"
    }`}
    role="status"
  >
    <span>{message}</span>
    <button
      type="button"
      className="message-close"
      onClick={() => setMessage("")}
      aria-label="Close message"
    >
      ×
    </button>
  </div>
)}
          <section className="stats-grid" id="dashboard">
            <div className="stat-card">
              <div className="stat-top">
                <span>Total Students</span>
                <div className="stat-icon green-icon">♙</div>
              </div>
              <h2>{totalStudents}</h2>
              <p>All registered students</p>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>Active Students</span>
                <div className="stat-icon light-green-icon">✓</div>
              </div>
              <h2>{activeStudents}</h2>
              <p>Currently active students</p>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>Average Marks</span>
                <div className="stat-icon yellow-icon">％</div>
              </div>
              <h2>{averageMarks}%</h2>
              <p>Average academic performance</p>
            </div>
          </section>

          <section className="panel form-panel" id="student-form">
            <div className="panel-heading">
              <div>
                <span className="section-eyebrow">STUDENT DETAILS</span>
                <h2>{editingId ? "Edit Student" : "Add New Student"}</h2>
                <p>Enter the student's personal and academic information.</p>
              </div>
              <div className="panel-heading-icon">＋</div>
            </div>

            <form onSubmit={handleSubmit} className="student-form">
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="name">Student Name</label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    placeholder="Enter full name"
                    value={form.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="rollNumber">Admission / Roll Number</label>
                  <input
                    id="rollNumber"
                    name="rollNumber"
                    type="text"
                    placeholder="Example: STU001"
                    value={form.rollNumber}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group full-width">
                  <label htmlFor="email">Email Address</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="student@example.com"
                    value={form.email}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="python">Python Marks</label>
                  <input
                    id="python"
                    name="python"
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Marks out of 100"
                    value={form.python}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="dbms">DBMS Marks</label>
                  <input
                    id="dbms"
                    name="dbms"
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Marks out of 100"
                    value={form.dbms}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="form-actions">
                {editingId && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={cancelEdit}
                  >
                    Cancel
                  </button>
                )}

                <button type="submit" className="primary-btn">
                  {editingId ? "Save Changes" : "Add Student"}
                </button>
              </div>
            </form>
          </section>

          <section className="panel records-panel" id="student-records">
            <div className="records-heading">
              <div>
                <span className="section-eyebrow">STUDENT DIRECTORY</span>
                <h2>Student Records</h2>
                <p>Manage and review all registered students.</p>
              </div>
              <span className="record-count">
                {filteredStudents.length} Records
              </span>
            </div>

            <div className="records-toolbar">
              <div className="search-wrapper">
                <span className="search-icon">⌕</span>
                <input
                  type="text"
                  placeholder="Search by name or roll number..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search students"
                />
              </div>

              <div className="export-actions" id="reports">
                <button
                  type="button"
                  className="excel-btn"
                  onClick={exportToExcel}
                >
                  ↓ Excel
                </button>
                <button
                  type="button"
                  className="pdf-btn"
                  onClick={exportToPDF}
                >
                  ↓ PDF
                </button>
              </div>
            </div>

            <div className="table-container">
              <table className="student-table">
                <thead>
                  <tr>
                    <th>STUDENT</th>
                    <th>ROLL NUMBER</th>
                    <th>EMAIL ADDRESS</th>
                    <th>ACADEMIC MARKS</th>
                    <th>STATUS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="empty-state">
                        Loading student records...
                      </td>
                    </tr>
                  ) : filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="empty-state">
                        No students found. Add a student to get started.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((student) => (
                      <tr key={student._id}>
                        <td>
                          <div className="student-name-cell">
                            <div className="student-avatar">
                              {(student.name || "S").charAt(0).toUpperCase()}
                            </div>
                            <strong>{student.name}</strong>
                          </div>
                        </td>

                        <td>
                          <span className="roll-number">
                            {student.rollNumber}
                          </span>
                        </td>

                        <td className="email-cell">{student.email}</td>

                        <td>
                          <div className="marks-cell">
                            {(student.marks || []).map((mark, index) => (
                              <span key={mark._id || index}>
                                {mark.subject}: {mark.score}
                              </span>
                            ))}
                          </div>
                        </td>

                        <td>
                          <span
                            className={
                              student.isActive
                                ? "status-badge active-status"
                                : "status-badge inactive-status"
                            }
                          >
                            {student.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="view-action"
                              onClick={() => viewStudent(student)}
                            >
                              View
                            </button>

                            <button
                              type="button"
                              className="edit-action"
                              onClick={() => editStudent(student)}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              className="password-action"
                              onClick={() => setStudentPassword(student)}
                            >
                              Set Password
                            </button>

                            <button
                              type="button"
                              className="delete-action"
                              onClick={() => deleteStudent(student._id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {selectedStudent && (
            <section
              className="panel profile-panel"
              id="student-profile"
            >
              <div className="records-heading">
                <div>
                  <span className="section-eyebrow">STUDENT INFORMATION</span>
                  <h2>Student Profile</h2>
                  <p>Personal details and academic performance.</p>
                </div>

                <button
                  type="button"
                  className="close-profile"
                  onClick={() => setSelectedStudent(null)}
                >
                  ×
                </button>
              </div>

              <div className="profile-header">
                <div className="profile-avatar">
                  {(selectedStudent.name || "S").charAt(0).toUpperCase()}
                </div>

                <div>
                  <h3>{selectedStudent.name}</h3>
                  <p>{selectedStudent.rollNumber}</p>
                  <span
                    className={
                      selectedStudent.isActive
                        ? "status-badge active-status"
                        : "status-badge inactive-status"
                    }
                  >
                    {selectedStudent.isActive ? "Active Student" : "Inactive Student"}
                  </span>
                </div>
              </div>

              <div className="profile-details">
                <div className="detail-box">
                  <span>EMAIL ADDRESS</span>
                  <strong>{selectedStudent.email}</strong>
                </div>
                <div className="detail-box">
                  <span>ROLL NUMBER</span>
                  <strong>{selectedStudent.rollNumber}</strong>
                </div>
              </div>

              <h3 className="academic-title">Academic Performance</h3>

              <div className="academic-grid">
                {(selectedStudent.marks || []).map((mark, index) => (
                  <div className="academic-card" key={mark._id || index}>
                    <span>{mark.subject}</span>
                    <strong>{mark.score}/100</strong>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, Number(mark.score) || 0)
                          )}%`
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="performance-summary">
                <div>
                  <span>Total Marks</span>
                  <strong>{getStudentTotal(selectedStudent)}</strong>
                </div>
                <div>
                  <span>Average Percentage</span>
                  <strong>{getStudentAverage(selectedStudent)}%</strong>
                </div>
              </div>

              <div className="profile-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setSelectedStudent(null)}
                >
                  Close Profile
                </button>

                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => editStudent(selectedStudent)}
                >
                  Edit Student
                </button>
              </div>
            </section>
          )}

          <footer className="footer">
            <span>StudentHub Management Portal</span>
            <span>Student Records Made Simple</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

export default App;
