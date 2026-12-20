type Props = {
  id: number;
  name: string;
  description: string | null;
  html_url: string;
};

const Repo = ({ id, name, description, html_url }: Props) => {
  return (
    <div
      key={id}
      className="m-4 max-w-sm overflow-hidden rounded-sm bg-white p-4 shadow-lg"
    >
      <div className="mb-2 text-xl font-bold">{name}</div>
      <p className="mb-4 text-base text-gray-700">
        {description || "No description provided"}
      </p>
      <a
        href={html_url}
        className="text-blue-600 underline hover:text-blue-800"
      >
        {html_url}
      </a>
    </div>
  );
};

export default Repo;
