import { useEffect, useState } from "react";
import axios from "axios";
import { API } from "../api";
import NoDueCertificateDialog from "../components/NoDueCertificateDialog";
import { certificatePdfUrl, openPdf } from "../services/noDueCertificateApi";

// The No Due Certificate buttons of one FD or Loan row. With no certificate there is one button; with a certificate
// there are three. The same words repeat in every row, so each button also names its row for a screen reader
// ("Edit certificate for FD 1005"), and its visible words stay at the start of that name.
function CertificateActions({ item, recordType, onOpenDialog }) {
  const rowName = `${recordType} ${item.accountNo || item.loanNo || item.receiptNo || "-"}`;
  const firstButtonId = `certificate-first-${item._id}`; // where the focus goes when the button that opened the dialog is gone

  if (!item.certificateNo) {
    return (
      <button
        type="button"
        id={firstButtonId}
        className="row-action"
        aria-label={`Issue No Due Certificate for ${rowName}`}
        onClick={() => onOpenDialog(item, "issue")}
      >
        Issue No Due Certificate
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        id={firstButtonId}
        className="row-action"
        aria-label={`Download Certificate for ${rowName}`}
        onClick={() => openPdf(certificatePdfUrl(recordType, item._id))}
      >
        Download Certificate
      </button>
      <button
        type="button"
        className="row-action row-action-quiet"
        aria-label={`Edit certificate for ${rowName}`}
        onClick={() => onOpenDialog(item, "edit")}
      >
        Edit
      </button>
      <button
        type="button"
        className="row-action row-action-danger"
        aria-label={`Delete certificate for ${rowName}`}
        onClick={() => onOpenDialog(item, "delete")}
      >
        Delete
      </button>
    </>
  );
}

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

  // The No Due Certificate dialog that is open: { type: "FD" | "LOAN", id, action: "issue" | "edit" | "delete" }
  const [certificateDialog, setCertificateDialog] = useState(null);
  // The row whose dialog just closed, until the focus is sure to be back in the page (see the effect below).
  const [rowToFocus, setRowToFocus] = useState(null);

  const openCertificateDialog = (item, action) =>
    setCertificateDialog({ type: appliedFilters.type, id: item._id, action });
  const closeCertificateDialog = () => {
    setRowToFocus(certificateDialog.id);
    setCertificateDialog(null);
  };

  // The dialog gives the focus back to the button that opened it. After an Issue or a Delete that button is gone,
  // because the row now has other buttons, and the focus would fall to the top of the page. Then it goes to the
  // first certificate button of the row. (The dialog has closed by the time this runs, so the page can take focus.)
  useEffect(() => {
    if (certificateDialog || !rowToFocus) return;
    if (!document.activeElement || document.activeElement === document.body) {
      document.getElementById(`certificate-first-${rowToFocus}`)?.focus();
    }
    setRowToFocus(null);
  }, [certificateDialog, rowToFocus]);

  // The dialog reports every change it makes, so the row shows the certificate's new state at once.
  const updateCertificateRow = (view) =>
    setData((rows) =>
      rows.map((row) =>
        row._id === view.record.id ? { ...row, certificateNo: view.certificateNo, closureDate: view.closureDate } : row
      )
    );

  const toggleRowActions = (id) => {
    setOpenActionsRow((prev) => (prev === id ? null : id));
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
                {currentData.map((item) => (
                  <tr key={item._id}>
                    <td>{item.receiptNo || "-"}</td>
                    <td className="col-secondary-id">{item.chitGroup || item.accountNo || item.loanNo || "-"}</td>
                    <td>{item.createdAt ? new Date(item.createdAt).toLocaleString() : "-"}</td>
                    <td className="text-center">
                      <div className="actions-cell">
                        <button
                          type="button"
                          className="row-action"
                          onClick={() => openPdf(`${API}/${appliedFilters.type.toLowerCase()}/${item._id}/pdf`)}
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
                              <CertificateActions
                                item={item}
                                recordType={appliedFilters.type}
                                onOpenDialog={openCertificateDialog}
                              />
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

      {certificateDialog && (
        <NoDueCertificateDialog
          recordType={certificateDialog.type}
          recordId={certificateDialog.id}
          action={certificateDialog.action}
          onChanged={updateCertificateRow}
          onClose={closeCertificateDialog}
        />
      )}
    </div>
  );
}
