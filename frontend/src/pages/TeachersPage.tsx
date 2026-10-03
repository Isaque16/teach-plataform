export default function TeachersPage() {
  return (
    <div className="min-h-screen p-4 md:p-10">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl font-bold mb-4">
          Find Teachers
        </h1>
        <p className="text-lg text-gray-600 mb-8">
          Explore our qualified teachers and find the ideal one for your needs.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Placeholder cards */}
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
              <div className="w-full h-48 bg-gray-300" />
              <div className="p-6">
                <h3 className="text-xl font-semibold mb-2">Teacher {i}</h3>
                <p className="text-gray-600 text-sm mb-4">Specialization in: Subject {i}</p>
                <div className="flex justify-between items-center">
                  <span className="text-orange-strong font-semibold">${(50 * i).toFixed(2)}/lesson</span>
                  <button className="py-2 px-4 rounded bg-orange-strong hover:bg-orange-700 text-white font-semibold transition-colors">
                    View Profile
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}