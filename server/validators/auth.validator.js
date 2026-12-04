import { body } from "express-validator";

export const registerValidator = [
  body("name").trim().notEmpty().isLength({ max: 120 }).withMessage("Name is required and must be at most 120 characters"),
  body("email").isEmail().normalizeEmail().withMessage("Valid email required"),
  body("practiceName").optional({ checkFalsy: true }).trim().isLength({ max: 120 }).withMessage("Practice name must be at most 120 characters"),
  body("password")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters")
    .matches(/[A-Z]/).withMessage("Must contain uppercase letter")
    .matches(/[0-9]/).withMessage("Must contain a number"),
];

export const loginValidator = [
  body("email").isEmail().normalizeEmail().withMessage("Valid email required"),
  body("password").notEmpty().withMessage("Password is required"),
];
