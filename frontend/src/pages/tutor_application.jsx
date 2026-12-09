import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

function Tutor_Application() {

  // wth am i doing
  // on submit:
  // "upload" file to forms/tutor_apps (how?)
  // upload qualifications to api/classes/application
  const [user, setUser] = useState({});
  // const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(null);
  const [error, setError] = useState(null);
  // const [requestedClass, setRequestedClass] = useState(-1);
  const [qualifications, setQualifications] = useState("");
  const [gwa, setGwa] = useState("");
  const [standing, setStanding] = useState("");
  const navigate = useNavigate();

  function handleSubmit(e) {
    e.preventDefault();

    const formData = new FormData();
    formData.append("qualifications", qualifications);
    formData.append("gwa", gwa);
    formData.append("standing", standing);
  }

  useEffect(() => {
    const access = localStorage.getItem("access");
    if (!access) {
      navigate("/login", { replace: true });
      return;
    }
    const fetchUser = async () => {
      try {
        const headers = { Authorization: `Bearer ${access}` };
        const response = await fetch("/api/auth/me/", { headers });
        // if (!response.ok) {
        //   throw new Error("Failed to load user. Try again.");
        // }

        if (response.status === 401) {
          localStorage.removeItem("access");
          localStorage.removeItem("refresh");
          navigate("/login", { replace: true });
          return;
        }
        if (!response.ok) {
          throw new Error("Could not load your account. Please try again.");
        }
        const data = await response.json();
        setUser(data);
        console.log(data);
      } catch (error) {
        console.log(error)
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [])

  return (
    <div>
      <h1>Tutor Application</h1>
      <p>For: {user["name"] ?? "Loading..."}</p>
    
      <form method="POST" onSubmit={handleSubmit} className="space-y-4">

        <div className="space-y-1">
          <label htmlFor="qualifications" className="text-sm text-gray-700">
            Write your qualifications
          </label>
          <input
            id="qualifications"
            type="text"
            autoComplete="qualifications"
            required
            value={qualifications}
            onChange={(e) => setQualifications(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="gwa" className="text-sm text-gray-700">
            Upload your Transcription of Grades (PDF)
          </label>
          <input
            id="gwa"
            type="file"
            required
            value={gwa}
            onChange={(e) => setGwa(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="standing" className="text-sm text-gray-700">
            Upload your Proof of Standing (PDF)
          </label>
          <input
            id="standing"
            type="file"
            required
            value={standing}
            onChange={(e) => setStanding(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>



        <button
        type="submit"
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
      >
        Submit Application
      </button>
      </form>
    </div>
  );
}

export default Tutor_Application
