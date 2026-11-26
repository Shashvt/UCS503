import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../components/navbar";
import "../App.css";

const years = [
  { id: 1, name: "1st Year", desc: "First Year Undergraduate" },
  { id: 2, name: "2nd Year", desc: "Second Year Undergraduate" },
  { id: 3, name: "3rd Year", desc: "Third Year Undergraduate" },
  { id: 4, name: "4th Year", desc: "Fourth Year Final Undergraduate" },
];

const ClassSelectYear: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const stream = queryParams.get("stream") || "";

  const handleYearClick = (yearId: number) => {
    navigate(`/select-class-subject?stream=${encodeURIComponent(stream)}&year=${yearId}`);
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <Navbar />
      <section className="flex-1 flex flex-col items-center py-12 px-4 max-w-4xl mx-auto w-full">
        <div className="text-center mb-8">
          <span className="text-sm font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
            Join Class &bull; Step 2 of 3
          </span>
          <h1 className="text-3xl font-bold text-gray-900 mt-3">Select Your Academic Year</h1>
          {stream && (
            <p className="text-sm text-gray-600 mt-2 font-medium">
              Selected Branch:{" "}
              <span className="bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded">
                {stream}
              </span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-2xl">
          {years.map((year) => (
            <div
              key={year.id}
              onClick={() => handleYearClick(year.id)}
              className="bg-white rounded-xl border border-gray-200 shadow-sm p-8 flex flex-col items-center justify-center cursor-pointer hover:shadow-lg hover:border-blue-500 hover:bg-blue-50/50 transition duration-200 group text-center"
            >
              <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xl mb-3 group-hover:bg-blue-600 group-hover:text-white transition">
                {year.id}
              </div>
              <h2 className="text-xl font-bold text-gray-800 group-hover:text-blue-700 transition">
                {year.name}
              </h2>
              <p className="text-xs text-gray-500 mt-1">{year.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-8">
          <button
            onClick={() => navigate("/class-select-stream")}
            className="text-sm text-gray-600 hover:text-blue-600 font-medium underline flex items-center gap-1"
          >
            &larr; Change Branch / Stream
          </button>
        </div>
      </section>
    </div>
  );
};

export default ClassSelectYear;
