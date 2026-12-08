import { useState } from "react";
import axios from "axios";
import { API } from "../api";

const initialForm = {
  customerId: "", name: "", contact: "", chitDate: "",
  chitAmount: "", chitGroup: "", chitMonth: "", totalMonth: "",
  modeOfTransfer: "", transactionId: "", collateralReceived: ""
};

const fields = {
  customerId: "Customer ID", name: "Name",
  contact: "Contact Details", chitDate: "Payment Date",
  chitAmount: "Chit Amount", chitGroup: "Chit Group", chitMonth: "Chit Month",
  totalMonth: "Total No.of month", modeOfTransfer: "Mode of Transfer",
  collateralReceived: "Collateral Received", transactionId: "Transaction Id"
};

const dateFields = ["chitDate"];

const REQUIRED_FIELDS = ["customerId","name","contact","chitAmount","chitDate","chitGroup","chitMonth","totalMonth","collateralReceived","modeOfTransfer"];

const FIELD_GROUPS = [
  { title: "Customer Details", keys: ["customerId", "name", "contact"] },
  { title: "Product Details", keys: ["chitGroup", "chitDate", "chitAmount", "chitMonth", "totalMonth"] },
  { title: "Payment Details", keys: ["modeOfTransfer", "transactionId", "collateralReceived"] },
];

export default function Chit() {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [created, setCreated] = useState(null);

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: "" });
  };

  const validate = () => {
    const newErrors = {};
    REQUIRED_FIELDS.forEach(f => {
      if (!form[f]) newErrors[f] = "This field is required";
    });
    ["chitAmount","chitMonth","totalMonth"].forEach(f => {
      if (form[f] && isNaN(form[f])) newErrors[f] = "Must be a valid number";
    });
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return alert("Fix validation errors first");
    try {
      const { data } = await axios.post(`${API}/chit`, form);
      setCreated(data);
    } catch (err) {
      alert("Error creating chit: " + (err.response?.data?.error || err.message));
    }
  };

  const download = async () => {
    try {
      const res = await fetch(`${API}/chit/${created._id}/pdf`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${created.receiptNo}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("Error downloading receipt: " + err.message);
    }
  };

  const createAnother = () => {
    setForm(initialForm);
    setErrors({});
    setCreated(null);
  };

  const renderField = (key) => (
    <label key={key}>
      <span>
        {fields[key]} {REQUIRED_FIELDS.includes(key) && <span style={{color:'red'}}>*</span>}
      </span>
      {key === "modeOfTransfer" ? (
        <select name={key} value={form[key]} onChange={change}>
          <option value="">-- Select --</option>
          <option value="NEFT/RTGS">NEFT/RTGS</option>
          <option value="UPI">UPI</option>
          <option value="CASH">CASH</option>
          <option value="CHEQUE">CHEQUE</option>
        </select>
      ) : key === "collateralReceived" ? (
        <select name={key} value={form[key]} onChange={change}>
          <option value="">-- Select --</option>
          <option value="YES">YES</option>
          <option value="NO">NO</option>
        </select>
      ) : (
        <input type={dateFields.includes(key) ? "date":"text"} name={key} value={form[key] || ""} onChange={change} />
      )}
      {errors[key] && <span className="error">{errors[key]}</span>}
    </label>
  );

  return (
    <div className="container extra-form-container">
      <h2>Chit</h2>

      {created && (
        <div className="receipt-panel">
          <div className="receipt-panel-info">
            <span>Chit Created</span>
            <strong>{created.receiptNo}</strong>
          </div>
          <div className="receipt-panel-actions">
            <button type="button" onClick={download}>Download Receipt</button>
            <button type="button" onClick={createAnother}>Create Another</button>
          </div>
        </div>
      )}

      <form onSubmit={submit}>
        {FIELD_GROUPS.map(group => (
          <fieldset className="form-section" key={group.title}>
            <legend>{group.title}</legend>
            <div className="form-section-grid">
              {group.keys.map(renderField)}
            </div>
          </fieldset>
        ))}

        <div style={{gridColumn:'1 / -1'}}>
          <button type="submit">Create Chit</button>
        </div>
      </form>
    </div>
  );
}
