/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The commit being built, set by the GitHub workflows. */
  readonly VITE_BUILD_ID?: string;
}
