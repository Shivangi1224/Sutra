"""Unified AgenticOrchestrator facade for Backend FastAPI routers."""

from backend.adapters.channel_dispatch import ChannelDispatchAgent
from backend.agents.coordinator_agent import MilestoneCoordinatorAgent
from backend.agents.gatekeeper_agent import DocumentGatekeeperAgent
from backend.agents.ingestion_agent import IngestionWorkflowAgent
from backend.agents.matching_agent import SmartMatchingAgent
from backend.agents.nlp_agent import NLPIntentExplainerAgent
from backend.agents.paste_confirm_agent import PasteConfirmAgent
from backend.bus.event_bus import AgentEventBus, default_bus


class AgenticOrchestrator:
    """Wires all code-first logistics agents onto a shared AgentEventBus."""

    def __init__(self, bus: AgentEventBus = default_bus) -> None:
        self.bus = bus
        self.ingestion = IngestionWorkflowAgent(bus=bus)
        self.matching = SmartMatchingAgent(bus=bus)
        self.nlp = NLPIntentExplainerAgent(bus=bus)
        self.paste_confirm = PasteConfirmAgent(bus=bus)
        self.coordinator = MilestoneCoordinatorAgent(bus=bus)
        self.gatekeeper = DocumentGatekeeperAgent(bus=bus)
        self.dispatcher = ChannelDispatchAgent(bus=bus)


default_orchestrator = AgenticOrchestrator()
