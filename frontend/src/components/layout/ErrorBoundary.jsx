import React from "react";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: "100vh",
            background: "#060d17",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "'Outfit',sans-serif",
          }}
        >
          <div
            style={{
              background: "#0d1b2a",
              border: "1px solid rgba(239,68,68,.3)",
              borderRadius: 14,
              padding: "36px 40px",
              maxWidth: 480,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 40, marginBottom: 16 }}>⚠</div>
            <div
              style={{
                color: "#ef4444",
                fontWeight: 700,
                fontSize: 18,
                marginBottom: 8,
              }}
            >
              Something went wrong
            </div>
            <div
              style={{
                color: "#94a3b8",
                fontSize: 12,
                marginBottom: 20,
                fontFamily: "monospace",
                background: "#060d17",
                borderRadius: 8,
                padding: "10px 14px",
                textAlign: "left",
                wordBreak: "break-all",
              }}
            >
              {this.state.error?.message}
            </div>
            <button
              onClick={() => this.setState({ error: null })}
              style={{
                background: "#f59e0b",
                color: "#000",
                border: "none",
                borderRadius: 8,
                padding: "10px 22px",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
                fontFamily: "'Outfit',sans-serif",
                marginRight: 8,
              }}
            >
              Dismiss
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{
                background: "transparent",
                color: "#94a3b8",
                border: "1px solid rgba(148,163,184,.3)",
                borderRadius: 8,
                padding: "10px 22px",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
                fontFamily: "'Outfit',sans-serif",
              }}
            >
              Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
