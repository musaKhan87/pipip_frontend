import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config/api";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./AuthProvider";

const AreaContext = createContext(undefined);

function normalizeSelectionForAreas(ids, areas, isSuperAdmin) {
  const uniqueIds = [
    ...new Set(
      (ids || [])
        .map(String)
        .map((s) => s.trim())
        .filter((s) => s && s !== "all")
    ),
  ];

  if (isSuperAdmin && Array.isArray(areas) && areas.length > 0 && uniqueIds.length > 0) {
    const allAreaIds = [
      ...new Set(areas.map((a) => String(a._id)).filter(Boolean)),
    ];
    const selectedSet = new Set(uniqueIds);
    const allSelected =
      allAreaIds.length > 0 && allAreaIds.every((id) => selectedSet.has(id));

    if (allSelected) {
      return [];
    }
  }

  return uniqueIds;
}

export function AreaProvider({ children }) {
  const { user, isSuperAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [areas, setAreas] = useState([]);

  // Store selected area IDs as an array of strings. Empty array means "All Areas (Global)"
  const [selectedAreaIds, setSelectedAreaIdsState] = useState(() => {
    try {
      const storedMulti = localStorage.getItem("pipip_selected_areas");
      if (storedMulti) {
        const parsed = JSON.parse(storedMulti);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(String);
        }
      }
      const legacy = localStorage.getItem("pipip_selected_area");
      if (legacy && legacy !== "all") {
        return legacy.split(",").map((s) => s.trim()).filter(Boolean);
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Fetch active areas for the header selector
  useEffect(() => {
    const fetchAreas = async () => {
      try {
        const { data } = await axios.get(`${API_BASE_URL}/areas`);
        const nextAreas = Array.isArray(data) ? data : [];
        setAreas(nextAreas);

        // Auto-heal stale localStorage full-hub array to Global [] for Super Admin
        if (isSuperAdmin && nextAreas.length > 0) {
          let healed = false;
          setSelectedAreaIdsState((prev) => {
            const normalized = normalizeSelectionForAreas(prev, nextAreas, true);
            if (prev.length > 0 && normalized.length === 0) {
              healed = true;
              localStorage.setItem("pipip_selected_areas", JSON.stringify([]));
              localStorage.setItem("pipip_selected_area", "all");
              return [];
            }
            return prev;
          });
          if (healed) {
            delete axios.defaults.headers.common["x-area-id"];
            queryClient.invalidateQueries();
          }
        }
      } catch (err) {
        console.error("Failed to fetch areas for selector:", err);
      }
    };
    if (user) {
      fetchAreas();
    }
  }, [user, isSuperAdmin, queryClient]);

  // Compute assigned area IDs for non-superadmin (Manager / Staff)
  const userAssignedAreaIds = useMemo(() => {
    if (!user || isSuperAdmin) return [];
    const assignedIds = [];
    if (user.areaId) {
      const aId = user.areaId._id ? user.areaId._id.toString() : user.areaId.toString();
      if (aId) assignedIds.push(aId);
    }
    if (user.assigned_areas && user.assigned_areas.length > 0) {
      user.assigned_areas.forEach((a) => {
        const aId = a._id ? a._id.toString() : a.toString();
        if (aId && !assignedIds.includes(aId)) {
          assignedIds.push(aId);
        }
      });
    }
    return assignedIds;
  }, [user, isSuperAdmin]);

  // Areas accessible to the current user (All areas for Super Admin, only assigned areas for Staff/Manager)
  const accessibleAreas = useMemo(() => {
    if (isSuperAdmin) return areas;
    if (userAssignedAreaIds.length === 0) return [];
    const matched = areas.filter((a) => userAssignedAreaIds.includes(a._id?.toString()));
    if (matched.length > 0) return matched;
    // Fallback to populated user objects if /areas hasn't resolved yet
    const fallback = [];
    if (user?.areaId && typeof user.areaId === "object") fallback.push(user.areaId);
    if (Array.isArray(user?.assigned_areas)) {
      user.assigned_areas.forEach((a) => {
        if (a && typeof a === "object" && !fallback.some((f) => f._id === a._id)) {
          fallback.push(a);
        }
      });
    }
    return fallback;
  }, [isSuperAdmin, areas, userAssignedAreaIds, user]);

  // Keep selectedAreaIds synced for Manager / Staff vs Super Admin
  useEffect(() => {
    if (!user) return;

    if (!isSuperAdmin) {
      setSelectedAreaIdsState((prev) => {
        const validPrev = prev.filter((id) => userAssignedAreaIds.includes(id));
        return validPrev.length > 0 ? validPrev : userAssignedAreaIds;
      });
    }
  }, [user, isSuperAdmin, userAssignedAreaIds]);

  // Always expose normalized IDs so all-hubs-checked immediately reflects Global [] for Super Admin
  const normalizedSelectedAreaIds = useMemo(
    () => normalizeSelectionForAreas(selectedAreaIds, areas, isSuperAdmin),
    [selectedAreaIds, areas, isSuperAdmin]
  );

  // Sync axios header whenever normalizedSelectedAreaIds changes
  useEffect(() => {
    if (normalizedSelectedAreaIds && normalizedSelectedAreaIds.length > 0) {
      axios.defaults.headers.common["x-area-id"] = normalizedSelectedAreaIds.join(",");
    } else {
      delete axios.defaults.headers.common["x-area-id"];
    }
  }, [normalizedSelectedAreaIds]);

  // Master setter for multi-area selection
  const setSelectedAreaIds = (ids) => {
    let rawIds = [];
    if (Array.isArray(ids)) {
      rawIds = ids;
    } else if (typeof ids === "string") {
      if (ids !== "all" && ids.trim() !== "") {
        rawIds = ids.split(",");
      }
    }

    const cleanIds = normalizeSelectionForAreas(rawIds, areas, isSuperAdmin);

    setSelectedAreaIdsState(cleanIds);
    localStorage.setItem("pipip_selected_areas", JSON.stringify(cleanIds));
    localStorage.setItem("pipip_selected_area", cleanIds.length > 0 ? cleanIds.join(",") : "all");

    if (cleanIds.length > 0) {
      axios.defaults.headers.common["x-area-id"] = cleanIds.join(",");
    } else {
      delete axios.defaults.headers.common["x-area-id"];
    }

    // Invalidate all React Query hooks so all stats, cards, lists immediately refetch with new area scope
    queryClient.invalidateQueries();
  };

  // Toggle single area in/out of checklist
  const toggleAreaId = (areaId) => {
    if (!areaId || areaId === "all") {
      setSelectedAreaIds(isSuperAdmin ? [] : userAssignedAreaIds);
      return;
    }

    const strId = String(areaId);
    if (!isSuperAdmin && !userAssignedAreaIds.includes(strId)) {
      return;
    }

    let next;
    if (normalizedSelectedAreaIds.includes(strId)) {
      next = normalizedSelectedAreaIds.filter((id) => id !== strId);
      // For staff/manager, keep at least 1 hub selected (or reset to all assigned hubs)
      if (!isSuperAdmin && next.length === 0) {
        next = userAssignedAreaIds;
      }
    } else {
      next = [...normalizedSelectedAreaIds, strId];
    }
    setSelectedAreaIds(next);
  };

  // Select all specific areas
  const selectAllAreas = () => {
    setSelectedAreaIds(isSuperAdmin ? [] : userAssignedAreaIds);
  };

  // Clear all selections (resets to global All or all assigned hubs)
  const clearAllAreas = () => {
    setSelectedAreaIds(isSuperAdmin ? [] : userAssignedAreaIds);
  };

  // Backward compatibility: selectedAreaId string
  const selectedAreaId = useMemo(() => {
    if (normalizedSelectedAreaIds.length === 0) return "all";
    if (normalizedSelectedAreaIds.length === 1) return normalizedSelectedAreaIds[0];
    return normalizedSelectedAreaIds.join(",");
  }, [normalizedSelectedAreaIds]);

  const setSelectedAreaId = (val) => {
    setSelectedAreaIds(val);
  };

  const isAreaSelected = (areaId) => {
    if (areaId === "all") return normalizedSelectedAreaIds.length === 0;
    return normalizedSelectedAreaIds.includes(String(areaId));
  };

  const selectedAreaObj = useMemo(() => {
    if (normalizedSelectedAreaIds.length === 1) {
      return areas.find((a) => a._id?.toString() === normalizedSelectedAreaIds[0]) || null;
    }
    return null;
  }, [areas, normalizedSelectedAreaIds]);

  const selectedAreaObjects = useMemo(() => {
    if (normalizedSelectedAreaIds.length === 0) return areas;
    return areas.filter((a) => normalizedSelectedAreaIds.includes(a._id?.toString()));
  }, [areas, normalizedSelectedAreaIds]);

  return (
    <AreaContext.Provider
      value={{
        areas,
        accessibleAreas,
        selectedAreaIds: normalizedSelectedAreaIds,
        selectedAreaId,
        setSelectedAreaIds,
        setSelectedAreaId,
        toggleAreaId,
        selectAllAreas,
        clearAllAreas,
        isAreaSelected,
        selectedAreaObj,
        selectedAreaObjects,
        isSuperAdmin,
      }}
    >
      {children}
    </AreaContext.Provider>
  );
}

export function useAdminArea() {
  const context = useContext(AreaContext);
  if (context === undefined) {
    throw new Error("useAdminArea must be used within an AreaProvider");
  }
  return context;
}

export const useArea = useAdminArea;
