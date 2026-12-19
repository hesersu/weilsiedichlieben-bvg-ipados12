import "./polyfills";
import React from "react";
import ReactDOM from "react-dom/client";
import {
  StyleProvider,
  legacyLogicalPropertiesTransformer,
} from "@ant-design/cssinjs";
import "./index.css";
import App from "./App";

// Safari before 14.1 (e.g. an iPad Air on iPadOS 12) ignores `gap` in flex
// layouts. Mark <html> so index.css can fall back to margins.
function supportsFlexGap() {
  const flex = document.createElement("div");
  flex.style.display = "flex";
  flex.style.flexDirection = "column";
  flex.style.rowGap = "1px";
  flex.appendChild(document.createElement("div"));
  flex.appendChild(document.createElement("div"));
  document.body.appendChild(flex);
  const supported = flex.scrollHeight === 1;
  document.body.removeChild(flex);
  return supported;
}
if (!supportsFlexGap()) {
  document.documentElement.classList.add("no-flex-gap");
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    {/* Old Safari knows neither :where() nor logical properties such as
        margin-inline, so antd writes classic selectors and properties. */}
    <StyleProvider
      hashPriority="high"
      transformers={[legacyLogicalPropertiesTransformer]}
    >
      <App />
    </StyleProvider>
  </React.StrictMode>
);
