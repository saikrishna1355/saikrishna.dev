import mongoose, { Schema } from "mongoose";
import { CONTACT_LIMITS } from "./contact";

const ContactSubmissionSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: CONTACT_LIMITS.name },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: CONTACT_LIMITS.email },
  message: { type: String, required: true, trim: true, minlength: 10, maxlength: CONTACT_LIMITS.message },
  status: { type: String, enum: ["new", "replied"], default: "new", index: true },
}, { timestamps: true, collection: "contactsubmissions" });

export const ContactSubmission = mongoose.models.ContactSubmission
  || mongoose.model("ContactSubmission", ContactSubmissionSchema);
