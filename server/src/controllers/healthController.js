
export const getHealth = (req, res) => {
  res.status(200).json({
    success: true,
    message: "DataHarmonist API is running successfully",
    application: "DataHarmonist",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
};
