import { useState } from "react";
import axios from "axios";
import { API } from "../api";

export default function Report() {
  const [type, setType] = useState("CHIT");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [appliedFilters, setAppliedFilters] = useState(null);
  const [openActionsRow, setOpenActionsRow] = useState(null);
  const itemsPerPage = 10;

  const fetchReport = async () => {
    if (!start || !end) return alert("Select start and end dates");
    setLoading(true);
    try {
      const res = await axios.get(`${API}/report`, {
        params: { type, start, end, t: Date.now() },
      });
      setData(res.data);
      setAppliedFilters({ type, start, end });
      setCurrentPage(1);
      setOpenActionsRow(null);
    } catch (err) {
      console.error("Error fetching report:", err.message);
      alert("Failed to fetch report");
    } finally {
      setLoading(false);
    }
  };

  const indexOfLast = currentPage * itemsPerPage;
  const indexOfFirst = indexOfLast - itemsPerPage;
  const currentData = data.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.ceil(data.length / itemsPerPage);

  const goToPage = (page) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
  };

  const [certTarget, setCertTarget] = useState(null);
  const [certType, setCertType] = useState(null); // "FD" or "LOAN"
  const [certForm, setCertForm] = useState({ closureDate: "", closureAmount: "", address: "" });
  const [certSubmitting, setCertSubmitting] = useState(false);

  const openNoDueCertificateForm = (id, forType) => {
    setCertTarget(id);
    setCertType(forType);
    setCertForm({ closureDate: "", closureAmount: "", address: "" });
  };

  const closeNoDueCertificateForm = () => {
    setCertTarget(null);
    setCertType(null);
  };

  const toggleRowActions = (id) => {
    setOpenActionsRow((prev) => (prev === id ? null : id));
  };

  const downloadExistingCertificate = (id, forType) => {
    window.open(`${API}/${forType.toLowerCase()}/${id}/no-due-certificate/pdf`, "_blank");
  };

  const submitNoDueCertificate = async (e) => {
    e.preventDefault();
    if (!certForm.closureDate || !certForm.closureAmount) {
      return alert("Closure Date and Closure/Paid Amount are required");
    }

    const typePath = certType.toLowerCase();
    setCertSubmitting(true);
    try {
      const { data: updated } = await axios.post(`${API}/${typePath}/${certTarget}/no-due-certificate`, certForm);
      setData((prev) =>
        prev.map((item) =>
          item._id === certTarget
            ? { ...item, certificateNo: updated.certificateNo, closureDate: updated.closureDate }
            : item
        )
      );
      window.open(`${API}/${typePath}/${certTarget}/no-due-certificate/pdf`, "_blank");
      closeNoDueCertificateForm();
    } catch (err) {
      alert("Failed to generate No Due Certificate: " + (err.response?.data?.error || err.message));
    } finally {
      setCertSubmitting(false);
    }
  };

  return (
    <div className="container extra-form-container">
      <h2>Report</h2>

<div
  className="form-row"
  style={{
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: "15px",
    maxWidth: "800px",
    marginBottom: "20px",
    padding: "15px",
    backgroundColor: "#f8f9fa",
    borderRadius: "8px",
    boxShadow: "0 2px 5px rgba(0,0,0,0.1)",
    alignItems: "end"
  }}
>
  <label style={{ display: "flex", flexDirection: "column", fontWeight: "500" }}>
    Type:
    <select value={type} onChange={e => setType(e.target.value)} style={{ padding: "6px", borderRadius: "4px", marginTop: "5px" }}>
      <option value="CHIT">CHIT</option>
      <option value="FD">FD</option>
      <option value="LOAN">LOAN</option>
    </select>
  </label>

  <label style={{ display: "flex", flexDirection: "column", fontWeight: "500" }}>
    Start Date:
    <input type="date" value={start} onChange={e => setStart(e.target.value)} style={{ padding: "6px", borderRadius: "4px", marginTop: "5px" }} />
  </label>

  <label style={{ display: "flex", flexDirection: "column", fontWeight: "500" }}>
    End Date:
    <input type="date" value={end} onChange={e => setEnd(e.target.value)} style={{ padding: "6px", borderRadius: "4px", marginTop: "5px" }} />
  </label>

  <button
    onClick={fetchReport}
    disabled={loading}
    style={{
      backgroundColor: "#4a90e2",
      color: "#fff",
      border: "none",
      borderRadius: "5px",
      cursor: "pointer",
      fontWeight: "500",
      padding: "10px 0"
    }}
  >
    {loading ? "Loading..." : "Get Report"}
  </button>
</div>


      <div className="report-table">
        {appliedFilters && (
          <p className="report-applied-filters">
            Showing <strong>{appliedFilters.type}</strong> · {appliedFilters.start} to {appliedFilters.end}
          </p>
        )}
        {currentData.length > 0 ? (
          <>
            <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Receipt No</th>
                  <th className="col-secondary-id">Chit/FD/Loan No</th>
                  <th>Created At</th>
                  <th className="text-center">Downloads</th>
                </tr>
              </thead>
              <tbody>
                {currentData.map((item, idx) => (
                  <tr key={idx}>
                    <td>{item.receiptNo || "-"}</td>
                    <td className="col-secondary-id">{item.chitGroup || item.accountNo || item.loanNo || "-"}</td>
                    <td>{item.createdAt ? new Date(item.createdAt).toLocaleString() : "-"}</td>
                    <td className="text-center">
                      <div className="actions-cell">
                        <button
                          className="btn btn-success btn-download"
                          onClick={() => window.open(`${API}/${appliedFilters.type.toLowerCase()}/${item._id}/pdf`, "_blank")}
                          style={{ marginTop: 0 }}
                        >
                          <i className="bi bi-download me-1"></i>Download PDF
                        </button>
                        {(appliedFilters.type === "FD" || appliedFilters.type === "LOAN") && (
                          <>
                            <button
                              className="btn-more-actions"
                              onClick={() => toggleRowActions(item._id)}
                              aria-expanded={openActionsRow === item._id}
                              aria-label={`More actions for ${item.receiptNo || "this row"}`}
                            >
                              More actions
                            </button>
                            <div className={`row-actions-menu ${openActionsRow === item._id ? "open" : ""}`}>
                              {item.certificateNo ? (
                                <button
                                  className="btn btn-success"
                                  onClick={() => downloadExistingCertificate(item._id, appliedFilters.type)}
                                  style={{ marginTop: 0, fontSize: "13px" }}
                                >
                                  Download Certificate
                                </button>
                              ) : (
                                <button
                                  className="btn btn-success"
                                  onClick={() => openNoDueCertificateForm(item._id, appliedFilters.type)}
                                  style={{ marginTop: 0, fontSize: "13px" }}
                                >
                                  Issue No Due Certificate
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>

            {/* Pagination Buttons */}
            <div className="pagination" style={{ marginTop: "15px", textAlign: "center" }}>
              <button onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 1}>Prev</button>
              {[...Array(totalPages)].map((_, i) => (
                <button
                  key={i}
                  onClick={() => goToPage(i + 1)}
                  style={{ fontWeight: currentPage === i + 1 ? "bold" : "normal" }}
                >
                  {i + 1}
                </button>
              ))}
              <button onClick={() => goToPage(currentPage + 1)} disabled={currentPage === totalPages}>Next</button>
            </div>
          </>
        ) : (
          <p>No records found</p>
        )}
      </div>

      {certTarget && (
        <div
          style={{
            position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: "rgba(0,0,0,0.4)",
            display: "flex", alignItems: "center", justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <form
            onSubmit={submitNoDueCertificate}
            style={{
              backgroundColor: "#fff", padding: "25px", borderRadius: "8px",
              width: "100%", maxWidth: "400px", boxShadow: "0 4px 20px rgba(0,0,0,0.2)",
            }}
          >
            <h3 style={{ marginTop: 0 }}>{certType === "LOAN" ? "Loan" : "FD"} No Due Certificate</h3>

            <label style={{ display: "flex", flexDirection: "column", marginBottom: "12px" }}>
              <span>{certType === "LOAN" ? "Settlement Date" : "Closure Date"} <span style={{ color: "red" }}>*</span></span>
              <input
                type="date"
                value={certForm.closureDate}
                onChange={e => setCertForm({ ...certForm, closureDate: e.target.value })}
                style={{ padding: "6px", borderRadius: "4px", marginTop: "5px" }}
                required
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", marginBottom: "12px" }}>
              <span>{certType === "LOAN" ? "Total Amount Paid (₹)" : "Closure / Maturity Amount (₹)"} <span style={{ color: "red" }}>*</span></span>
              <input
                type="number"
                value={certForm.closureAmount}
                onChange={e => setCertForm({ ...certForm, closureAmount: e.target.value })}
                style={{ padding: "6px", borderRadius: "4px", marginTop: "5px" }}
                required
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", marginBottom: "20px" }}>
              {certType === "LOAN" ? "Customer Address" : "Depositor Address"}
              <input
                type="text"
                value={certForm.address}
                onChange={e => setCertForm({ ...certForm, address: e.target.value })}
                style={{ padding: "6px", borderRadius: "4px", marginTop: "5px" }}
              />
            </label>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button type="button" onClick={closeNoDueCertificateForm} style={{ padding: "8px 16px" }}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={certSubmitting}
                style={{
                  backgroundColor: "#4a90e2", color: "#fff", border: "none",
                  borderRadius: "5px", padding: "8px 16px", cursor: "pointer",
                }}
              >
                {certSubmitting ? "Generating..." : "Generate"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
