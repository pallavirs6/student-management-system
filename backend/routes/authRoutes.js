
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Student from "../models/Student.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

// Login API
router.post("/login", async (req, res) => {
  try {
    const { admissionNumber, password } = req.body;

    if (!admissionNumber || !password) {
      return res.status(400).json({
        message: "Admission number and password are required."
      });
    }

    let user;
    let role;

    // Admin login
    if (
      admissionNumber === process.env.ADMIN_ADMISSION_NO &&
      process.env.ADMIN_PASSWORD_HASH
    ) {
      const isMatch = await bcrypt.compare(
        password,
        process.env.ADMIN_PASSWORD_HASH
      );

      if (isMatch) {
        user = {
          id: "admin",
          admissionNumber: process.env.ADMIN_ADMISSION_NO
        };
        role = "admin";
      }
    }

    // Student login
    if (!user) {
      const student = await Student.findOne({
        rollNumber: admissionNumber.trim(),
        isActive: true
      }).select("+passwordHash");

      if (student && student.passwordHash) {
        const isMatch = await bcrypt.compare(
          password,
          student.passwordHash
        );

        if (isMatch) {
          user = {
            id: student._id,
            admissionNumber: student.rollNumber,
            name: student.name
          };
          role = "student";
        }
      }
    }

    if (!user) {
      return res.status(401).json({
        message: "Invalid admission number or password."
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        role,
        admissionNumber: user.admissionNumber
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "1d"
      }
    );

    return res.json({
      message: "Login successful.",
      token,
      user: {
        ...user,
        role
      }
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Server error during login."
    });
  }
});

// Check logged-in user's session
router.get("/me", authenticate, async (req, res) => {
  try {
    if (req.user.role === "admin") {
      return res.json({
        id: "admin",
        admissionNumber: process.env.ADMIN_ADMISSION_NO,
        role: "admin"
      });
    }

    if (req.user.role === "student") {
      const student = await Student.findById(req.user.id);

      if (!student || !student.isActive) {
        return res.status(404).json({
          message: "Student account not found or inactive."
        });
      }

      return res.json({
        id: student._id,
        admissionNumber: student.rollNumber,
        name: student.name,
        role: "student"
      });
    }

    return res.status(403).json({
      message: "Invalid user role."
    });

  } catch (error) {
    console.error("Session error:", error);

    return res.status(500).json({
      message: "Unable to verify login session."
    });
  }
});

export default router;
