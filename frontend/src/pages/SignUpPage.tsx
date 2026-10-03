export default function SignUpPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 bg-gray-50">
      <div className="w-full max-w-md bg-white rounded-lg shadow-md p-8">
        <h1 className="text-3xl font-bold text-center mb-8">
          Create Account
        </h1>
        
        <form className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-semibold mb-2">Email</label>
            <input
              id="email"
              type="email"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-strong"
              placeholder="your@email.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-semibold mb-2">Password</label>
            <input
              id="password"
              type="password"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-strong"
              placeholder="••••••••"
            />
          </div>

          <div>
            <label htmlFor="accountType" className="block text-sm font-semibold mb-2">Account Type</label>
            <select id="accountType" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-strong">
              <option value="">Select...</option>
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
            </select>
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-lg bg-orange-strong hover:bg-orange-700 text-white font-semibold transition-colors duration-300 mt-6"
          >
            Create Account
          </button>
        </form>

        <p className="text-center mt-6 text-gray-600">
          Already have an account?{' '}
          <a href="/login" className="text-sky-600 hover:text-sky-700 font-semibold">
            Sign in
          </a>
        </p>
      </div>
    </div>
  )
}

