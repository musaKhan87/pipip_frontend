import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { toast } from "sonner";
import { API_BASE_URL } from "../config/api";

const API_URL = `${API_BASE_URL}/expenses`;

/* =========================
   GET ALL EXPENSES
   ========================= */
export function useExpenses(search = "", options = {}) {
  return useQuery({
    queryKey: ["expenses", search],
    queryFn: async () => {
      const { data } = await axios.get(API_URL, {
        params: search ? { search } : {},
      });
      return data;
    },
    ...options,
  });
}

/* =========================
   GET SINGLE EXPENSE
   ========================= */
export function useExpense(id, options = {}) {
  return useQuery({
    queryKey: ["expenses", id],
    queryFn: async () => {
      const { data } = await axios.get(`${API_URL}/${id}`);
      return data;
    },
    enabled: !!id,
    ...options,
  });
}

/* =========================
   CREATE EXPENSE
   ========================= */
export function useCreateExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (expenseData) => {
      const isFormData = expenseData instanceof FormData;
      const { data } = await axios.post(
        API_URL,
        expenseData,
        isFormData
          ? {
              headers: {
                "Content-Type": "multipart/form-data",
              },
            }
          : {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      toast.success("Expense submitted successfully 🎉");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to submit expense");
    },
  });
}

/* =========================
   UPDATE EXPENSE
   ========================= */
export function useUpdateExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, expenseData }) => {
      const isFormData = expenseData instanceof FormData;
      const { data } = await axios.put(
        `${API_URL}/${id}`,
        expenseData,
        isFormData
          ? {
              headers: {
                "Content-Type": "multipart/form-data",
              },
            }
          : {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      toast.success("Expense updated successfully 🎉");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to update expense");
    },
  });
}

/* =========================
   VERIFY & MARK EXPENSE PAID
   ========================= */
export function useMarkExpensePaid() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, payment_status = "paid" }) => {
      const { data } = await axios.patch(`${API_URL}/${id}/pay`, {
        payment_status,
      });
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      toast.success(
        variables?.payment_status === "unpaid"
          ? "Expense marked as Unpaid"
          : "Expense verified & marked as Paid"
      );
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to update payment status");
    },
  });
}