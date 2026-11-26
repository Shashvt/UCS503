import React from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/navbar";
import "../App.css";

const streams = [
  { id: "COE", name: "Computer Engineering (COE)" },
  { id: "COBS", name: "Computer Science and Business Systems (COBS)" },
  { id: "COPC", name: "Computer Science (COPC)" },
  { id: "ENC", name: "Electronics and Computers (ENC)" },
  { id: "ECE", name: "Electronics and Communication (ECE)" },
  { id: "EIC", name: "Electronics and Instrumentation (EIC)" },
  { id: "MECH", name: "Mechanical Engineering (MECH)" },
  { id: "MECHTRONICS", name: "Mechatronics (MECHTRONICS)" },
  { id: "CIVIL", name: "Civil Engineering (CIVIL)" },
  { id: "BIOTECH", name: "Biotechnology (BIOTECH)" },
];

const ClassSelectStream: React.FC = () => {
  const navigate = useNavigate();

  const handleStreamClick = (streamId: string) => {
    navigate(`/class-select-year?stream=${streamId}`);
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <Navbar />
      <section className="flex-1 flex flex-col items-center py-12 px-4 max-w-5xl mx-auto w-full">
        <div className="text-center mb-8">
          <span className="text-sm font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
            Join Class &bull; Step 1 of 3
          </span>
          <h1 className="text-3xl font-bold text-gray-900 mt-3">Select Your Branch / Stream</h1>
          <p className="text-gray-600 text-sm mt-1">
            Choose your engineering branch to view relevant classroom subjects
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full">
          {streams.map((stream) => (
            <div
              key={stream.id}
              onClick={() => handleStreamClick(stream.id)}
              className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 flex items-center justify-between cursor-pointer hover:shadow-md hover:border-blue-500 hover:bg-blue-50/40 transition duration-200 group"
            >
              <div>
                <span className="text-xs font-bold text-blue-600 bg-blue-100/60 px-2 py-0.5 rounded">
                  {stream.id}
                </span>
                <h2 className="text-lg font-semibold text-gray-800 mt-2 group-hover:text-blue-700 transition">
                  {stream.name}
                </h2>
              </div>
              <span className="text-gray-400 group-hover:text-blue-600 text-xl font-bold transition">
                &rarr;
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default ClassSelectStream;
