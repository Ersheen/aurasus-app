"use client";
import { useState } from "react";
import { createClient } from "./src/lib/supabase/client";

export default function TestAuth() {
  const [status, setStatus] = useState("Testing...");
  
  const testAnonymousSignIn = async () => {
    setStatus("Attempting anonymous sign-in...");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInAnonymously();
      
      if (error) {
        setStatus(`Error: ${error.message} (code: ${error.code || 'N/A'})`);
        console.error("Full error object:", error);
        return;
      }
      
      if (data?.user) {
        setStatus(`Success! User ID: ${data.user.id}`);
        console.log("User:", data.user);
      } else {
        setStatus("Error: No user returned");
      }
    } catch (err) {
      setStatus(`Exception: ${err}`);
      console.error("Exception:", err);
    }
  };
  
  return (
    <div style={{ padding: "2rem", textAlign: "center" }}>
      <h2>Test Anonymous Sign-In</h2>
      <p>Status: {status}</p>
      <button onClick={testAnonymousSignIn} style={{ padding: "1rem", marginTop: "1rem" }}>
        Test Anonymous Sign-In
      </button>
    </div>
  );
}