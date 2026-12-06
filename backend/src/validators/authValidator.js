import { body } from "express-validator";

export const registerValidator = [
  body("name").trim().isLength({ min: 4, max: 32 }).withMessage("Name must be between 4 and 32 characters."),
  body("username").trim().isLength({ min: 4, max: 32 }).withMessage("Username must be between 4 and 32 characters.").matches(/^[a-zA-Z0-9_]+$/).withMessage("Username can only contain letters, numbers, and underscores."),
  body("email").trim().isEmail().withMessage("Enter a valid email address.").normalizeEmail(),
  body("password").isLength({ min: 6, max: 72 }).withMessage("Password must be between 6 and 72 characters."),
  body("confirmPassword").custom((value, { req }) => value === req.body.password).withMessage("Passwords do not match."),
];
export const loginValidator = [
  body("identifier").trim().notEmpty().withMessage("Username or email is required."),
  body("password").notEmpty().withMessage("Password is required."),
];
