const mongoose = require("mongoose");

const esignRecordSchema = new mongoose.Schema(
  {
    booking_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      index: true,
    },
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    reference_id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    document_id: {
      type: String,
      default: null,
      index: true,
    },
    document_name: {
      type: String,
      default: "Pipip_Rental_Agreement.pdf",
    },
    signer_user_ref_id: {
      type: String,
      default: null,
    },
    signer_id: {
      type: String,
      default: null,
    },
    esign_link: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ["initiated", "pending", "completed", "rejected", "expired", "failed"],
      default: "initiated",
      index: true,
    },
    signer_status: {
      type: String,
      default: null,
    },
    reject_reason: {
      type: String,
      default: null,
    },
    signed_document_url: {
      type: String,
      default: null,
    },
    signed_at: {
      type: Date,
      default: null,
    },
    invitation_expires_at: {
      type: Date,
      default: null,
    },
    last_resent_at: {
      type: Date,
      default: null,
    },
    last_checked_at: {
      type: Date,
      default: null,
    },
    webhook_events_count: {
      type: Number,
      default: 0,
    },
    provider_metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    initiated_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

esignRecordSchema.index({ booking_id: 1, createdAt: -1 });

module.exports = mongoose.model("EsignRecord", esignRecordSchema);
