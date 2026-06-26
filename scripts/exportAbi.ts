import fs from "fs";
import hre from "hardhat";
import path from "path";

async function main() {
  // 获取合约artifact
  const artifact = await hre.artifacts.readArtifact("MyERC20");
  // 只导出ABI到abi文件夹
  const outDir = path.resolve(
    "D:\\GoProjects\\hardhat3-project\\erc20_go_Demo\\scripts",
    "../abi",
  );
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
  fs.writeFileSync(
    path.join(outDir, "MyERC20.abi.json"),
    JSON.stringify(artifact.abi, null, 2),
  );
  console.log("ABI导出完成：abi/MyERC20.abi.json");
}
main().catch(console.error);
