import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Navbar from "../components/navbar";
import axios from "axios";
import { API_BASE_URL } from "../config/api";

const ClassSelectSubject: React.FC = () => {
  const [subjects, setSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const year = queryParams.get("year");
  const stream = queryParams.get("stream");

  useEffect(() => {
    const fetchSubjects = async () => {
      try {
        const token = localStorage.getItem("authToken");
        const queryStr =
          year || stream
            ? `?year=${encodeURIComponent(year || "")}&stream=${encodeURIComponent(stream || "")}`
            : "";

        const response = await axios.post(
          `${API_BASE_URL}/api/v1/fetch-subjects-class${queryStr}`,
          {
            year: year || undefined,
            stream: stream || undefined,
          },
          {
            withCredentials: true,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          }
        );

        const data = await response.data;
        setSubjects(data.subjects || []);
        setLoading(false);
      } catch (err) {
        setError("Error fetching subjects. Try again later.");
        setLoading(false);
      }
    };

    fetchSubjects();
  }, [year, stream]);

  const handleSubjectClick = (subjectCode: string) => {
    const streamPart = stream ? `&stream=${encodeURIComponent(stream)}` : "";
    const yearPart = year ? `&year=${encodeURIComponent(year)}` : "";
    navigate(`/join-class?subject=${encodeURIComponent(subjectCode)}${streamPart}${yearPart}`);
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <Navbar />
      <section className="flex-grow py-12 flex flex-col items-center max-w-6xl mx-auto px-4 w-full">
        <div className="text-center mb-8">
          <span className="text-sm font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
            Join Class &bull; Step 3 of 3
          </span>
          <h1 className="text-3xl font-bold text-gray-900 mt-3">Select Subject</h1>
          {(stream || year) && (
            <div className="flex items-center justify-center gap-2 mt-2">
              {stream && (
                <span className="bg-blue-100 text-blue-800 text-xs font-bold px-2.5 py-1 rounded">
                  Branch: {stream}
                </span>
              )}
              {year && (
                <span className="bg-purple-100 text-purple-800 text-xs font-bold px-2.5 py-1 rounded">
                  Year: {year}
                </span>
              )}
            </div>
          )}
        </div>

        {loading && (
          <div className="text-center text-gray-700 py-12">Loading subjects...</div>
        )}
        {error && <div className="text-center text-red-600 mb-6">{error}</div>}

        {!loading && subjects.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 w-full">
            {subjects.map((subject, index) => (
              <div
                key={index}
                className="bg-white border border-gray-200 shadow-sm rounded-xl p-6 cursor-pointer hover:shadow-lg hover:border-blue-500 hover:bg-blue-50/40 transition duration-200 flex flex-col items-center justify-center text-center min-h-[120px]"
                onClick={() => handleSubjectClick(subject)}
              >
                <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-sm mb-2">
                  📚
                </div>
                <p className="text-lg font-bold text-gray-800">{subject}</p>
                <span className="text-xs text-blue-600 font-semibold mt-2">
                  View Classrooms &rarr;
                </span>
              </div>
            ))}
          </div>
        ) : (
          !loading && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center max-w-md w-full">
              <div className="text-4xl mb-3">🔍</div>
              <h3 className="text-lg font-bold text-gray-800 mb-2">No subjects found</h3>
              <p className="text-sm text-gray-600 mb-6">
                {stream || year
                  ? `There are no classes created yet for ${stream || ""} ${year ? `Year ${year}` : ""}.`
                  : "No subjects are currently available."}
              </p>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => navigate("/create-class")}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg text-sm transition"
                >
                  Create a Classroom
                </button>
                <button
                  onClick={() => navigate("/class-select-stream")}
                  className="text-gray-600 hover:text-blue-600 text-sm py-2 font-medium"
                >
                  &larr; Choose another branch or year
                </button>
              </div>
            </div>
          )
        )}

        <div className="mt-8">
          <button
            onClick={() => navigate("/class-select-stream")}
            className="text-sm text-gray-600 hover:text-blue-600 font-medium underline flex items-center gap-1"
          >
            &larr; Change Branch / Year
          </button>
        </div>
      </section>
    </div>
  );
};

export default ClassSelectSubject;
