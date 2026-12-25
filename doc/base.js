const { createEmptyPackage, LivePackageView } = _LivePackage;
const { Card, Typography, Descriptions } = antd;

const BaseExample = () => {
  const pkg = createEmptyPackage();
  return (
    <Card title=".live 包示例" size="small">
      <Descriptions size="small" column={1} style={{ marginBottom: 16 }}>
        <Descriptions.Item label="包名称">{pkg.manifest.name}</Descriptions.Item>
        <Descriptions.Item label="入口">{pkg.manifest.entry}</Descriptions.Item>
        <Descriptions.Item label="文件">{Object.keys(pkg.files).join(', ')}</Descriptions.Item>
      </Descriptions>
      <Typography.Paragraph type="secondary">以下由 LivePackageView 按 manifest 渲染：</Typography.Paragraph>
      <div style={{ border: '1px solid #f0f0f0', borderRadius: 6, padding: 12 }}>
        <LivePackageView pkg={pkg} />
      </div>
    </Card>
  );
};

render(<BaseExample />);
