import "reflect-metadata";
import "../apps/kampanykorut/src/di/container";
import "./styles.css";
import type { GlobalProvider } from "@ladle/react";

export const Provider: GlobalProvider = ({ children }) => children;
