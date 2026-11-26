import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/navbar";
import axios from "axios";
import { API_BASE_URL } from "../config/api";
import { IClass } from "../interfaces/class";
import { toast } from "react-toastify";

const MyClasses: React.FC = () => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState<IClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const token = localStorage.getItem("authToken");
        const response = await axios.get(
          `${API_BASE_URL}/api/v1/fetch-class`,
          {
            withCredentials: true,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          }
        );
        setClasses(response.data.classrooms || []);
        setLoading(false);
      } catch (err: any) {
        console.error("Fetch classes error:", err);
        setError("Error fetching classes. Try again later.");
        setLoading(false);
      }
    };

    fetchClasses();
  }, []);

  const handleManageClick = (classItem: IClass) => {
    const classId = classItem.ID || (classItem as any).id || (classItem as any).Id;
    if (!classId || classId === "undefined") {
      toast.error("Could not find classroom identifier.");
      return;
    }
    navigate(`/class-details/${classId}`);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />
      <section className="flex-1 py-12 px-4 max-w-6xl mx-auto w-full">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900">Your Classes</h1>
            <p className="text-sm text-gray-600 mt-1">
              Manage study materials, files, and student assignments for your classes
            </p>
          </div>
          <button
            onClick={() => navigate("/create-class")}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-lg text-sm transition shadow-sm"
          >
            + Create New Class
          </button>
        </div>

        {loading && (
          <div className="text-center text-gray-600 py-12">Loading your classes...</div>
        )}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-center mb-6">
            {error}
          </div>
        )}

        {!loading && classes.length > 0 ? (
          <div className="bg-white shadow-sm border border-gray-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Class Name
                    </th>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Stream
                    </th>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Subject
                    </th>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Year
                    </th>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Created Date
                    </th>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {classes.map((classItem, index) => {
                    const classId = classItem.ID || (classItem as any).id || (classItem as any).Id;
                    const name = classItem.Name || (classItem as any).name || "Class";
                    const stream = classItem.Stream || (classItem as any).stream;
                    const subject = classItem.Subject || (classItem as any).subject;
                    const year = classItem.Year || (classItem as any).year;
                    const createdDate = classItem.CreatedDate || (classItem as any).createdDate;

                    return (
                      <tr key={classId || index} className="hover:bg-blue-50/30 transition">
                        <td className="px-6 py-4 font-semibold text-gray-900 text-sm whitespace-nowrap">
                          {name}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700 whitespace-nowrap">
                          <span className="bg-blue-50 text-blue-700 text-xs font-bold px-2 py-0.5 rounded">
                            {stream}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700 whitespace-nowrap">
                          {subject}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700 whitespace-nowrap">
                          {year}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                          {createdDate ? new Date(createdDate).toLocaleDateString() : "-"}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <button
                            onClick={() => handleManageClick(classItem)}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
                          >
                            <span>📁</span> Manage & Files
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          !loading && (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center max-w-md mx-auto">
              <div className="text-4xl mb-3">🎓</div>
              <h3 className="text-lg font-bold text-gray-800 mb-2">No classrooms yet</h3>
              <p className="text-sm text-gray-600 mb-6">
                You haven&apos;t created any classes. Create your first class to upload notes, lectures, and assignments.
              </p>
              <button
                onClick={() => navigate("/create-class")}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg text-sm transition"
              >
                + Create a Classroom
              </button>
            </div>
          )
        )}
      </section>
    </div>
  );
};

export default MyClasses;
