import { useState } from "react";
import axios from "axios";
import { API } from "../api";

const initialForm = {
  customerId:"", loanNo:"", name:"", contact:"",
  loanOpenDate:"", loanClosingDate:"", loanAmount:"",
  modeOfTransfer:"", rateOfInterest:"", paymentMethod:"", interestPerMonth:"", transactionId: "", collateralReceived: ""
};

const fields = {
  customerId:"Customer ID", loanNo:"Loan Number", name:"Name",
  contact:"Contact Details", loanOpenDate:"Loan Open Date", loanClosingDate:"Loan Closing Date",
  loanAmount:"Loan Amount", modeOfTransfer:"Mode of Transfer", rateOfInterest:"Rate of Interest",
  paymentMethod:"Payment Method", interestPerMonth:"Interest Amount", transactionId: "Transaction Id",
  collateralReceived: "Collateral Received",
};

const dateFields = ["loanOpenDate","loanClosingDate"];

const REQUIRED_FIELDS = ["customerId","loanNo","name","contact","loanOpenDate","loanClosingDate","loanAmount","rateOfInterest","interestPerMonth","modeOfTransfer","paymentMethod","collateralReceived"];

const FIELD_GROUPS = [
  { title: "Customer Details", keys: ["customerId", "name", "contact"] },
  { title: "Product Details", keys: ["loanNo", "loanOpenDate", "loanClosingDate", "loanAmount", "rateOfInterest", "interestPerMonth"] },
  { title: "Payment Details", keys: ["modeOfTransfer", "paymentMethod", "transactionId", "collateralReceived"] },
];

export default function Loan() {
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
    ["loanAmount","interestPerMonth"].forEach(f => {
      if (form[f] && isNaN(form[f])) newErrors[f] = "Must be a valid number";
    });
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return alert("Fix validation errors first");
    try {
      const { data } = await axios.post(`${API}/loan`, form);
      setCreated(data);
    } catch (err) {
      alert((err.response?.data?.error || err.message));
    }
  };

  const download = async () => {
    try {
      const res = await fetch(`${API}/loan/${created._id}/pdf`);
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
      ) : key === "paymentMethod" ? (
        <select name={key} value={form[key]} onChange={change}>
          <option value="">-- Select --</option>
          <option value="MI">MI</option>
          <option value="ME">ME</option>
          <option value="DR">DR</option>
        </select>
      ) : key === "collateralReceived" ? (
        <select name={key} value={form[key]} onChange={change}>
          <option value="">-- Select --</option>
          <option value="YES">YES</option>
          <option value="NO">NO</option>
        </select>
      ) : (
        <input type={dateFields.includes(key) ? "date":"text"} name={key} value={form[key]||""} onChange={change} />
      )}
      {errors[key] && <span className="error">{errors[key]}</span>}
    </label>
  );

  return (
    <div className="container extra-form-container">
      <h2>Loan</h2>

      {created && (
        <div className="receipt-panel">
          <div className="receipt-panel-info">
            <span>Loan Created</span>
            <strong>{created.receiptNo} · {created.loanNo}</strong>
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
          <button type="submit">Create Loan</button>
        </div>
      </form>
    </div>
  );
}
