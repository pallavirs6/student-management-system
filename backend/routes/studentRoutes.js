
import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Student from "../models/Student.js";
import { authenticate, allowRoles } from "../middleware/auth.js";

const router = express.Router();

// All student routes require login
router.use(authenticate);

// 1. STUDENT: VIEW OWN PROFILE
router.get("/me", allowRoles("student"), async (req, res) => {
    try {
        const student = await Student.findById(req.user.id);

        if (!student || !student.isActive) {
            return res.status(404).json({
                success: false,
                message: "Student not found or account inactive"
            });
        }

        res.status(200).json({
            success: true,
            data: student
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// 2. ADMIN: ADD STUDENT
router.post("/", allowRoles("admin"), async (req, res) => {
    try {
        const { name, rollNumber, email, marks, isActive } = req.body;

        const student = new Student({
            name,
            rollNumber,
            email,
            marks,
            ...(isActive !== undefined && { isActive })
        });

        const savedStudent = await student.save();

        res.status(201).json({
            success: true,
            message: "Student added successfully",
            data: savedStudent
        });

    } catch (error) {
        res.status(error.code === 11000 ? 409 : 400).json({
            success: false,
            message: error.code === 11000
                ? "Roll number or email already exists"
                : error.message
        });
    }
});

// 3. ADMIN: VIEW ALL STUDENTS
router.get("/", allowRoles("admin"), async (req, res) => {
    try {
        const students = await Student.find();

        res.status(200).json({
            success: true,
            count: students.length,
            data: students
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// 4. ADMIN: ASSIGN OR RESET STUDENT PASSWORD
router.put("/:id/password", allowRoles("admin"), async (req, res) => {
    try {
        const { password } = req.body;

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID"
            });
        }

        if (!password || password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters"
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const student = await Student.findByIdAndUpdate(
            req.params.id,
            { passwordHash },
            { new: true, runValidators: true }
        );

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Student password assigned successfully"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// 5. ADMIN: VIEW STUDENT BY ID
router.get("/:id", allowRoles("admin"), async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID"
            });
        }

        const student = await Student.findById(req.params.id);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.status(200).json({
            success: true,
            data: student
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// 6. ADMIN: UPDATE STUDENT
router.put("/:id", allowRoles("admin"), async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID"
            });
        }

        const { name, rollNumber, email, marks, isActive } = req.body;

        const updates = {};

        if (name !== undefined) updates.name = name;
        if (rollNumber !== undefined) updates.rollNumber = rollNumber;
        if (email !== undefined) updates.email = email;
        if (marks !== undefined) updates.marks = marks;
        if (isActive !== undefined) updates.isActive = isActive;

        const updatedStudent = await Student.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedStudent) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Student updated successfully",
            data: updatedStudent
        });

    } catch (error) {
        res.status(error.code === 11000 ? 409 : 400).json({
            success: false,
            message: error.code === 11000
                ? "Roll number or email already exists"
                : error.message
        });
    }
});

// 7. ADMIN: DELETE STUDENT
router.delete("/:id", allowRoles("admin"), async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID"
            });
        }

        const deletedStudent = await Student.findByIdAndDelete(
            req.params.id
        );

        if (!deletedStudent) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Student deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;
