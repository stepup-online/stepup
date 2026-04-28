"use client";

import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

interface Contract {
  id: string;
  title: string;
  status: string;
  partyName: string | null;
  startDate: string | null;
  endDate: string | null;
  contractValue: number;
  content: string | null;
  createdAt: string;
}

export default function ContractsWorkspace() {
  const [contracts, setContracts] = useState<Contract[]>([]);

  const loadContracts = async () => {
    try {
      const token = getAuthToken();
      if (!token) return;
      const data = await authorizedRequest<{ items: Contract[] }>("/api/v1/contracts", token);
      if (data && data.items) {
        setContracts(data.items);
      }
    } catch (error) {
      console.error("Failed to load contracts", error);
    }
  };

  useEffect(() => {
    void loadContracts();
  }, []);

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    try {
      const token = getAuthToken();
      if (!token) return;
      await authorizedRequest("/api/v1/contracts", token, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          title: formData.get("title") as string,
          partyName: formData.get("partyName") as string,
          status: (formData.get("status") as string) || "DRAFT",
          contractValue: Number(formData.get("contractValue")),
        })
      });
      (event.target as HTMLFormElement).reset();
      void loadContracts();
    } catch (error) {
      console.error("Failed to create contract", error);
    }
  };

  const handleUpdateStatus = async (contractId: string, status: string) => {
    try {
      const token = getAuthToken();
      if (!token) return;
      await authorizedRequest(`/api/v1/contracts/${contractId}`, token, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status })
      });
      void loadContracts();
    } catch (error) {
      console.error("Failed to update status", error);
    }
  };

  const handleDelete = async (contractId: string) => {
    try {
      const token = getAuthToken();
      if (!token) return;
      await authorizedRequest(`/api/v1/contracts/${contractId}`, token, {
        method: "DELETE"
      });
      void loadContracts();
    } catch (error) {
      console.error("Failed to delete contract", error);
    }
  };

  return (
    <SiteFrame>
      <section className="workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Contracts</div>
          <h2>New Contract</h2>
          <form className="auth-form" onSubmit={handleCreate}>
            <label className="field">
              <span>Title</span>
              <input name="title" required />
            </label>
            <label className="field">
              <span>Party Name</span>
              <input name="partyName" />
            </label>
            <label className="field">
              <span>Value</span>
              <input name="contractValue" type="number" defaultValue={0} />
            </label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="DRAFT">
                <option value="DRAFT">Draft</option>
                <option value="REVIEW">Review</option>
                <option value="APPROVED">Approved</option>
                <option value="SENT">Sent</option>
                <option value="SIGNED">Signed</option>
                <option value="EXPIRED">Expired</option>
              </select>
            </label>
            <button className="button button-secondary" type="submit">
              Create Contract
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Workspace</div>
          <h2>Contracts List</h2>
          <div className="workspace-list">
            {contracts.length ? (
              contracts.map((contract) => (
                <div key={contract.id} className="workspace-list-item">
                  <div>
                    <strong>{contract.title}</strong>
                    <p>{contract.partyName ? `Party: ${contract.partyName}` : "No party specified"}</p>
                    <p>Value: ${contract.contractValue}</p>
                    <p>Created: {new Date(contract.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="workspace-inline-actions">
                    <select
                      value={contract.status}
                      onChange={(e) => void handleUpdateStatus(contract.id, e.target.value)}
                    >
                      <option value="DRAFT">Draft</option>
                      <option value="REVIEW">Review</option>
                      <option value="APPROVED">Approved</option>
                      <option value="SENT">Sent</option>
                      <option value="SIGNED">Signed</option>
                      <option value="EXPIRED">Expired</option>
                    </select>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleDelete(contract.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">No contracts found.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
