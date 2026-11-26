const mongoose = require("mongoose");

const carRentalRequestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Customer name is required"],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Customer phone number is required"],
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    startDate: {
      type: Date,
      required: [true, "Start date & time is required"],
    },
    endDate: {
      type: Date,
      required: [true, "End date & time is required"],
    },
    preference: {
      type: String,
      enum: ["5 seater", "7 seater"],
      required: [true, "Car preference is required"],
    },
    distance: {
      type: Number,
      required: [true, "Estimated distance is required"],
      min: [1, "Distance must be at least 1 km"],
    },
    startLocation: {
      type: String,
      required: [true, "Pickup location is required"],
      trim: true,
    },
    endLocation: {
      type: String,
      required: [true, "Return location is required"],
      trim: true,
    },
    withDriver: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled"],
      default: "pending",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("CarRentalRequest", carRentalRequestSchema);
