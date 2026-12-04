import bcrypt from "bcryptjs";
import User from "../models/User.js";

export const hashPassword = async (plainPassword) => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainPassword, salt);
};

export const comparePassword = async (plainPassword, passwordHash) => {
  return bcrypt.compare(plainPassword, passwordHash);
};

export const findUserByEmail = async (email) => {
  return User.findOne({ email: email.toLowerCase().trim() });
};
