// // models/Customer.js
// const mongoose = require("mongoose");

// const customerSchema = new mongoose.Schema(
//   {
//     name: String,
//     phone: String,
//     email: String,
//     address: String,
//     id_proof_type: String,
//     id_proof_number: String,
//     aadhaar_image_url: String,
//     license_image_url: String,
//   },
//   { timestamps: true }
// );



// const customerSchema = new mongoose.Schema(
//   {
//     name: { type: String, required: true },
//     phone: { type: String, required: true, unique: true },
//     email: { type: String, default: null },
//     address: String,
//     id_proof_type: String,
//     id_proof_number: String,
//     aadhaar_image_url: { type: String, required: true },
//     license_image_url: { type: String, required: true },
//   },
//   { timestamps: true }
// );

// module.exports = mongoose.model("Customer", customerSchema);


// models/Customer.js
const mongoose = require("mongoose");

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, default: null },
    address: String,
    id_proof_type: String,
    id_proof_number: String,
    // Keep these for existing data/logic
    aadhaar_image_url: { type: String }, 
    license_image_url: { type: String },
    // New field for multiple docs
    extra_documents: { type: [String], default: [] },
    area_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Area",
      default: null,
    },
    aadhaar_kyc: {
      status: {
        type: String,
        enum: ["unverified", "pending", "verified", "failed", "expired"],
        default: "unverified",
      },
      verification_ref_id: { type: String, default: null },
      transaction_id: { type: String, default: null },
      masked_aadhaar: { type: String, default: null },
      verified_name: { type: String, default: null },
      verified_dob: { type: String, default: null },
      verified_gender: { type: String, default: null },
      verified_care_of: { type: String, default: null },
      verified_address: { type: String, default: null },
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
      verified_at: { type: Date, default: null },
      failure_reason: { type: String, default: null },
      photo_url: { type: String, default: null },
      aadhaar_pdf_url: { type: String, default: null },
      provider: { type: String, default: "signcare_digilocker" },
    },
    pan_kyc: {
      status: {
        type: String,
        enum: ["unverified", "pending", "verified", "not_fetched", "failed"],
        default: "unverified",
      },
      pan_number: { type: String, default: null },
      verified_name: { type: String, default: null },
      verified_dob: { type: String, default: null },
      transaction_id: { type: String, default: null },
      verified_at: { type: Date, default: null },
    },
    dl_kyc: {
      status: {
        type: String,
        enum: ["unverified", "pending", "verified", "not_fetched", "failed"],
        default: "unverified",
      },
      dl_number: { type: String, default: null },
      verified_name: { type: String, default: null },
      verified_dob: { type: String, default: null },
      father_or_husband_name: { type: String, default: null },
      verified_address: { type: String, default: null },
      issue_date: { type: String, default: null },
      valid_till: { type: String, default: null },
      vehicle_classes: { type: [String], default: [] },
      rto_name: { type: String, default: null },
      photo_url: { type: String, default: null },
      dl_pdf_url: { type: String, default: null },
      transaction_id: { type: String, default: null },
      verified_at: { type: Date, default: null },
    },
    signed_agreements: [
      {
        booking_id: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Booking",
          default: null,
        },
        document_id: { type: String, default: null },
        reference_id: { type: String, default: null },
        document_name: { type: String, default: "Rental Agreement" },
        status: { type: String, default: "completed" },
        signed_document_url: { type: String, required: true },
        signed_at: { type: Date, default: null },
        created_at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

customerSchema.index({ phone: 1 });
customerSchema.index({ name: 1 });
customerSchema.index({ email: 1 });
customerSchema.index({ area_id: 1 });
customerSchema.index({ "aadhaar_kyc.status": 1 });
customerSchema.index({ "aadhaar_kyc.transaction_id": 1 });
customerSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Customer", customerSchema);