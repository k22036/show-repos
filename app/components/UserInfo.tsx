type Props = {
  data: {
    login: string;
    html_url: string;
  };
};

const UserInfo = ({ data }: Props) => {
  return (
    <div className="container mx-auto mb-4 rounded-sm bg-white p-4 shadow-lg">
      <div className="mb-2 text-2xl font-bold">Username:</div>
      <div className="mb-4 text-xl">{data.login}</div>
      <div className="mb-2 text-2xl font-bold">GitHub:</div>
      <div className="text-xl">
        <a
          href={data.html_url}
          className="text-blue-600 underline hover:text-blue-800"
        >
          {data.html_url}
        </a>
      </div>
    </div>
  );
};

export default UserInfo;
