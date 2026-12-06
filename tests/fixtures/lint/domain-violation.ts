// Lint fixture for tests/lint/domain-boundary.test.ts.
// It breaks every domain-boundary rule (ADR-003) on purpose, as if it lived in src/domain/.
// `pnpm lint` ignores this folder and `tsc` excludes it; the test lints it explicitly.
import { useState } from "react";
import maplibregl from "maplibre-gl";
import * as THREE from "three";
import { TerraDraw } from "terra-draw";
import { createStore } from "zustand/vanilla";
import { App } from "../ui/App";
import { addSiteLayers } from "../map/siteLayers";
import { store } from "../../state/store";
import { loadSite } from "src/data/loader";

export function impure(): unknown[] {
  const width = window.innerWidth;
  const title = document.title;
  const request = fetch;
  const saved = localStorage;
  const roll = Math.random();
  const now = Date.now();
  const today = new Date();
  return [
    useState,
    maplibregl,
    THREE,
    TerraDraw,
    createStore,
    App,
    addSiteLayers,
    store,
    loadSite,
    width,
    title,
    request,
    saved,
    roll,
    now,
    today,
  ];
}
