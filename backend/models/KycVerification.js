const mongoose = require("mongoose");

const kycVerificationSchema = new mongoose.Schema(
  {
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
      index: true,
    },
    booking_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
      index: true,
    },
    request_id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    transaction_id: {
      type: String,
      default: null,
      index: true,
    },
    flow_type: {
      type: String,
      enum: ["aadhaar", "mobile"],
      default: "aadhaar",
    },
    requested_docs: {
      type: [String],
      default: ["ADHAR"],
    },
    status: {
      type: String,
      enum: ["initiated", "pending", "verified", "failed", "expired"],
      default: "initiated",
      index: true,
    },
    request_url: {
      type: String,
      default: null,
    },
    is_billable: {
      type: Boolean,
      default: false,
    },
    verified_details: {
      masked_aadhaar: { type: String, default: null },
      name: { type: String, default: null },
      dob: { type: String, default: null },
      gender: { type: String, default: null },
      phone: { type: String, default: null },
      address: { type: String, default: null },
      address_parts: {
        care_of: { type: String, default: null },
        house: { type: String, default: null },
        street: { type: String, default: null },
        landmark: { type: String, default: null },
        locality: { type: String, default: null },
        vtc: { type: String, default: null },
        post_office: { type: String, default: null },
        subdist: { type: String, default: null },
        district: { type: String, default: null },
        state: { type: String, default: null },
        pincode: { type: String, default: null },
        country: { type: String, default: null },
      },
      pincode: { type: String, default: null },
      state: { type: String, default: null },
      care_of: { type: String, default: null },
      photo_url: { type: String, default: null },
      aadhaar_pdf_url: { type: String, default: null },
    },
    pan_details: {
      status: {
        type: String,
        enum: ["not_requested", "pending", "verified", "not_fetched", "failed"],
        default: "not_requested",
      },
      pan_number: { type: String, default: null },
      name: { type: String, default: null },
      dob: { type: String, default: null },
      verified_at: { type: Date, default: null },
    },
    dl_details: {
      status: {
        type: String,
        enum: ["not_requested", "pending", "verified", "not_fetched", "failed"],
        default: "not_requested",
      },
      dl_number: { type: String, default: null },
      name: { type: String, default: null },
      dob: { type: String, default: null },
      father_or_husband_name: { type: String, default: null },
      address: { type: String, default: null },
      issue_date: { type: String, default: null },
      valid_till: { type: String, default: null },
      vehicle_classes: { type: [String], default: [] },
      rto_name: { type: String, default: null },
      photo_url: { type: String, default: null },
      dl_pdf_url: { type: String, default: null },
      verified_at: { type: Date, default: null },
    },
    provider_metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    failure_reason: {
      type: String,
      default: null,
    },
    verified_at: {
      type: Date,
      default: null,
    },
    last_checked_at: {
      type: Date,
      default: null,
    },
    consumed_by_customer: {
      type: Boolean,
      default: false,
    },
    initiated_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

kycVerificationSchema.index({ createdAt: -1 });

module.exports = mongoose.model("KycVerification", kycVerificationSchema);
