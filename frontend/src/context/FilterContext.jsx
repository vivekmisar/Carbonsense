import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { dataApi } from '../api/data.js';
import { useAuth } from './AuthContext.jsx';

const FilterContext = createContext(null);

export function FilterProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [filters, setFiltersState] = useState({
    sector: '',
    state: '',
    from: '',
    to: ''
  });

  const [meta, setMeta] = useState({
    sectors: [],
    states: [],
    industries: [],
    date_range: { from: '2021-01', to: '2023-12' },
    total_records: 0,
    latest_run: null
  });

  const [loadingMeta, setLoadingMeta] = useState(false);

  const fetchMeta = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setLoadingMeta(true);
      const res = await dataApi.getMeta();
      if (res) {
        setMeta(res);
      }
    } catch (err) {
      console.warn('[FilterContext] Failed to fetch metadata:', err.message);
    } finally {
      setLoadingMeta(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchMeta();
    const refreshForProject = () => {
      resetFilters();
      setMeta({ sectors: [], states: [], industries: [], date_range: { from: null, to: null }, total_records: 0, latest_run: null });
      fetchMeta();
    };
    window.addEventListener('carbonsense:project-change', refreshForProject);
    return () => window.removeEventListener('carbonsense:project-change', refreshForProject);
  }, [fetchMeta]);

  const setFilter = (key, value) => {
    setFiltersState((prev) => ({
      ...prev,
      [key]: value
    }));
  };

  const setFilters = (newFilters) => {
    setFiltersState((prev) => ({
      ...prev,
      ...newFilters
    }));
  };

  const resetFilters = () => {
    setFiltersState({
      sector: '',
      state: '',
      from: '',
      to: ''
    });
  };

  const value = {
    filters,
    setFilter,
    setFilters,
    resetFilters,
    meta,
    loadingMeta,
    refreshMeta: fetchMeta
  };

  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}

export function useFilters() {
  const ctx = useContext(FilterContext);
  if (!ctx) {
    throw new Error('useFilters must be used within a FilterProvider');
  }
  return ctx;
}
