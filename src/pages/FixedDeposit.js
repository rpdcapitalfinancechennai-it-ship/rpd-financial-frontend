import { useState } from "react";
import axios from "axios";
import { API } from "../api";

const initialForm = {
  customerId:'', name:'', date:'', accountNo:'',
  receivedWithThanksFrom:'', jointly:'', under:'',
  receivedDate:'', receivedAmount:'', period:'', roiPerAnnum:'',
  interestPayable:'', paymentDueDate:'', paymentDueAmount:'', payableTo:'',
  nomineeName:'', nomineeAddress:'', transactionId: "", accountDetails: "", monthlyInterest : "", monthlyInterestDate : ""
};

const fields = {
  customerId:'Customer ID', name:'Name', date:'Date',
  accountNo:'FD Account No', receivedWithThanksFrom:'Received with thanks from',
  jointly:'Jointly', under:'Under', receivedDate:'Received Date',
  receivedAmount:'Received Amount', period:'Period (Months/Year)',
  roiPerAnnum:'ROI Per Annum', paymentDueDate:'Payment Due Date',
  paymentDueAmount:'Payment Due Amount', payableTo:'Payable to',
  nomineeName:'Nominee name', nomineeAddress:'Nominee address',
  transactionId: "Transaction Id", accountDetails: "Account Details",
};

const dateFields = ["date", "receivedDate", "paymentDueDate"];

const REQUIRED_FIELDS = [
  "customerId", "name", "date", "accountNo", "receivedWithThanksFrom",
  "receivedDate", "receivedAmount", "period", "roiPerAnnum",
  "interestPayable", "paymentDueDate", "paymentDueAmount", "payableTo",
];

const FIELD_GROUPS = [
  { title: "Customer Details", keys: ["customerId", "name", "date", "receivedWithThanksFrom", "jointly", "under", "nomineeName", "nomineeAddress"] },
  { title: "Product Details", keys: ["accountNo", "receivedDate", "receivedAmount", "period", "roiPerAnnum", "accountDetails"] },
  { title: "Payment Details", keys: ["paymentDueDate", "paymentDueAmount", "payableTo", "transactionId"] },
];

export default function FixedDeposit() {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [created, setCreated] = useState(null);

  const change = e => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: "" });
  };

  const validate = () => {
    const newErrors = {};
    REQUIRED_FIELDS.forEach(field => {
      if (!form[field]) newErrors[field] = "This field is required";
    });

    ["receivedAmount", "roiPerAnnum", "paymentDueAmount", "monthlyInterest"].forEach(field => {
      if (form[field] && isNaN(form[field])) newErrors[field] = "Must be a valid number";
    });

    if (form.interestPayable !== "Monthly" && form.interestPayable !== "Maturity") {
      newErrors.interestPayable = "Please select a valid option";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const submit = async e => {
    e.preventDefault();
    if (!validate()) return;

    try {
      const { data } = await axios.post(`${API}/fd`, form);
      setCreated(data);
    } catch (err) {
      if (err.response) {
        alert((err.response.data.error || "Server error"));
      } else if (err.request) {
        alert("No response from server. Please try again.");
      } else {
        alert("Error: " + err.message);
      }
    }
  };

  const download = async () => {
    try {
      const res = await fetch(`${API}/fd/${created._id}/pdf`);
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${created.receiptNo}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("Error downloading FD: " + err.message);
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
        {fields[key]}{" "}
        {REQUIRED_FIELDS.includes(key) && <span style={{color:"red"}}>*</span>}
      </span>
      <input
        type={dateFields.includes(key) ? "date" : "text"}
        name={key}
        value={form[key]||''}
        onChange={change}
      />
      {errors[key] && <span className="error">{errors[key]}</span>}
    </label>
  );

  return (
    <div className="container extra-form-container">
      <h2>Fixed Deposit</h2>

      {created && (
        <div className="receipt-panel">
          <div className="receipt-panel-info">
            <span>FD Created</span>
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

              {group.title === "Product Details" && (
                <>
                  <label>
                    <span>
                      Interest Payable{" "}
                      <span style={{color:"red"}}>*</span>
                    </span>
                    <select name="interestPayable" value={form.interestPayable} onChange={change}>
                      <option value="">-- Select --</option>
                      <option value="Monthly">Monthly</option>
                      <option value="Maturity">Maturity</option>
                    </select>
                    {errors.interestPayable && <span className="error">{errors.interestPayable}</span>}
                  </label>

                  {form.interestPayable === "Monthly" && (
                    <>
                      <label>
                        <span>Monthly Interest Payable</span>
                        <input
                          type="text"
                          name="monthlyInterest"
                          value={form.monthlyInterest}
                          onChange={change}
                        />
                        {errors.monthlyInterest && <span className="error">{errors.monthlyInterest}</span>}
                      </label>

                      <label>
                        <span>Interest Payment Date</span>
                        <input
                          type="text"
                          name="monthlyInterestDate"
                          value={form.monthlyInterestDate}
                          onChange={change}
                        />
                        {errors.monthlyInterestDate && (
                          <span className="error">{errors.monthlyInterestDate}</span>
                        )}
                      </label>
                    </>
                  )}
                </>
              )}
            </div>
          </fieldset>
        ))}

        <div style={{gridColumn:'1 / -1'}}>
          <button type='submit'>Create FD</button>
        </div>
      </form>
    </div>
  );
}
